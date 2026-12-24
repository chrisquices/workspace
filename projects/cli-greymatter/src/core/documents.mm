#include "apple.hpp"
#include "job.hpp"
#import <AppKit/AppKit.h>
#include <miniz.h>
#include <libxml/HTMLparser.h>
#include <libxml/xmlreader.h>
#include <charconv>
#include <filesystem>
#include <map>
#include <set>
#include <fstream>

namespace gm {
namespace {
constexpr size_t mib=1<<20;
string_view view(const xmlChar* s) {
    return s?string_view(reinterpret_cast<const char*>(s)):string_view();
}
string attr(xmlNode* node,const char* name) {
    for(auto* a=node->properties;a;a=a->next)
        if(view(a->name)==name && a->children && a->children->type==XML_TEXT_NODE)
            return string(view(a->children->content));
    return {};
}

using DOM = std::unique_ptr<xmlDoc,decltype(&xmlFreeDoc)>;
DOM parse(string_view bytes,bool html=false) {
    if(bytes.size()>32*mib) throw std::runtime_error("Markup part exceeds 32 MiB");
    constexpr int flags=XML_PARSE_NONET|XML_PARSE_NOERROR|XML_PARSE_NOWARNING|XML_PARSE_COMPACT;
    auto doc=html ? htmlReadMemory(bytes.data(),int(bytes.size()),nullptr,"UTF-8",flags|HTML_PARSE_RECOVER)
                  : xmlReadMemory(bytes.data(),int(bytes.size()),nullptr,nullptr,flags);
    if(!doc) throw std::runtime_error("Invalid document markup");
    return DOM(doc,xmlFreeDoc);
}

void visit(xmlNode* node,const std::function<void(xmlNode*)>& action) {
    for(auto* p=node;p;p=p->next) {
        if(p->type!=XML_ELEMENT_NODE) continue;
        action(p);
        visit(p->children,action);
    }
}

void collect(xmlNode* node,string& text,bool all=false) {
    for(auto* p=node;p;p=p->next) {
        if(p->type==XML_TEXT_NODE || p->type==XML_CDATA_SECTION_NODE) {
            if(all) text+=view(p->content);
            continue;
        }
        if(p->type!=XML_ELEMENT_NODE) continue;
        auto tag=view(p->name);
        if(tag=="script" || tag=="style" || tag=="noscript" || tag=="head" || tag=="del" ||
           tag=="instrText" || tag=="object" || tag=="iframe") continue;
        if(tag=="tab" || tag=="s") text+=" ";
        if(tag=="br" || tag=="line-break") text+='\n';
        collect(p->children,text,all || tag=="t" || tag=="p" || tag=="h");
        if(tag=="p" || tag=="h" || tag=="div" || tag=="tr" || tag=="li" || tag=="table-row" ||
           tag=="section" || tag=="h1" || tag=="h2" || tag=="h3" || tag=="h4") text+='\n';
        if(tag=="td" || tag=="th" || tag=="table-cell" || tag=="tc") text+='\t';
    }
}

string body(string_view input,bool html=false,bool all=false) {
    auto doc=parse(input,html);
    string text;
    collect(xmlDocGetRootElement(doc.get()),text,html||all);
    return text;
}

void passages(Job& job,string_view text,Json meta) {
    // Bound tokenizer storage independently of file size. Break at a line or
    // word when possible and never split a UTF-8 sequence.
    size_t pos=0;
    while(!text.empty()) {
        size_t n=std::min<size_t>(text.size(),128*1024);
        if(n<text.size()) {
            auto last=text.substr(0,n).find_last_of(" \r\n\t");
            if(last!=string_view::npos && last>n/2) n=last+1;
            else while(n>0 && (uint8_t(text[n])&192)==128) --n;
        }
        if(!n) throw std::runtime_error("Invalid text encoding");
        meta["block"]=pos++;
        job.text(text.substr(0,n),meta);
        text.remove_prefix(n);
    }
}

struct Container {
    mz_zip_archive zip{};
    std::map<string,mz_uint> files;
    size_t expanded=0;
    explicit Container(const string& path) {
        if(!mz_zip_reader_init_file(&zip,path.c_str(),0)) throw std::runtime_error("Cannot read document archive");
        try {
            auto count=mz_zip_reader_get_num_files(&zip);
            if(count>100000) throw std::runtime_error("Too many document parts");
            for(mz_uint i=0;i<count;++i) {
                if(mz_zip_reader_is_file_a_directory(&zip,i)) continue;
                char name[4096]{};
                auto len=mz_zip_reader_get_filename(&zip,i,name,sizeof(name));
                if(!len || len>sizeof(name) || !files.emplace(name,i).second)
                    throw std::runtime_error("Ambiguous document part");
            }
        } catch(...) {mz_zip_reader_end(&zip); throw;}
    }
    ~Container(){mz_zip_reader_end(&zip);}
    string read(const string& name) {
        auto i=files.at(name);
        mz_zip_archive_file_stat st{};
        if(!mz_zip_reader_file_stat(&zip,i,&st) || st.m_is_encrypted)
            throw std::runtime_error("Encrypted or invalid document part");
        if(st.m_uncomp_size>64*mib || (expanded+=st.m_uncomp_size)>512*mib)
            throw std::runtime_error("Document expansion limit exceeded");
        string data(size_t(st.m_uncomp_size),'\0');
        if(!data.empty() && !mz_zip_reader_extract_to_mem(&zip,i,data.data(),data.size(),0))
            throw std::runtime_error("Unable to unpack document part");
        return data;
    }
    vector<string> numbered(string_view prefix) const {
        std::map<unsigned,string> parts;
        for(const auto& [s,_]:files) if(s.starts_with(prefix) && s.ends_with(".xml")) {
            unsigned index;
            auto end=s.data()+s.size()-4;
            auto pos=std::from_chars(s.data()+prefix.size(),end,index);
            if(pos.ec==std::errc() && pos.ptr==end) parts.emplace(index,s);
        }
        vector<string> ordered;
        for(auto& [_,s]:parts) ordered.push_back(std::move(s));
        return ordered;
    }
};

void spreadsheet(Container& zip,Job& job) {
    vector<string> shared;
    if(zip.files.contains("xl/sharedStrings.xml")) {
        auto doc=parse(zip.read("xl/sharedStrings.xml"));
        visit(xmlDocGetRootElement(doc.get()),[&](xmlNode* n){
            if(view(n->name)=="si") {
                if(shared.size()>=1000000) throw std::runtime_error("Too many spreadsheet strings");
                collect(n->children,shared.emplace_back());
            }
        });
    }
    for(const auto& name:zip.numbered("xl/worksheets/sheet")) {
        auto doc=parse(zip.read(name));
        string rows;
        size_t number=0, start=1;
        auto drain=[&]{
            if(!rows.empty()) passages(job,rows,{{"source","document"},{"part",name},{"first_row",start},{"last_row",number}});
            rows.clear(); start=number+1;
        };
        visit(xmlDocGetRootElement(doc.get()),[&](xmlNode* row){
            if(view(row->name)!="row") return;
            ++number;
            auto label=attr(row,"r");
            if(!label.empty()) std::from_chars(label.data(),label.data()+label.size(),number);
            for(auto* cell=row->children;cell;cell=cell->next) {
                if(view(cell->name)!="c") continue;
                string value;
                for(auto* c=cell->children;c;c=c->next)
                    if(view(c->name)=="v" || view(c->name)=="is") collect(c->children,value,true);
                if(attr(cell,"t")=="s") {
                    size_t idx=0;
                    auto num=std::from_chars(value.data(),value.data()+value.size(),idx);
                    if(num.ec!=std::errc() || idx>=shared.size()) throw std::runtime_error("Invalid shared string");
                    value=shared[idx];
                }
                if(rows.size()+value.size()>4*mib) throw std::runtime_error("Spreadsheet row too large");
                rows+=value; rows+='\t';
            }
            rows+='\n';
            if(rows.size()>24000 || number%100==0) drain();
        });
        drain();
    }
}

void epub(Container& zip,Job& job) {
    auto index=parse(zip.read("META-INF/container.xml"));
    string manifest;
    visit(xmlDocGetRootElement(index.get()),[&](xmlNode* node){
        if(view(node->name)=="rootfile" && manifest.empty()) manifest=attr(node,"full-path");
    });
    if(!zip.files.contains(manifest)) throw std::runtime_error("Missing EPUB package");
    auto book=parse(zip.read(manifest));
    std::map<string,string> parts;
    size_t chapter=0;
    visit(xmlDocGetRootElement(book.get()),[&](xmlNode* n){
        if(view(n->name)=="item") parts[attr(n,"id")]=attr(n,"href");
        if(view(n->name)!="itemref") return;
        auto href=parts.at(attr(n,"idref"));
        auto part=(std::filesystem::path(manifest).parent_path()/href).lexically_normal().string();
        ++chapter;
        if(!zip.files.contains(part)) {job.warn("document","Missing chapter");return;}
        passages(job,body(zip.read(part),true),{{"source","document"},{"chapter",chapter},{"part",part}});
    });
}

bool textlike(string_view s) {
    size_t controls=0;
    for(unsigned char c:s) {
        if(!c) return false;
        if(c<32 && c!='\n' && c!='\t' && c!='\r' && c!='\f') ++controls;
    }
    if(controls>2 || s.empty()) return false;
    for(size_t n=0; n<4 && n<s.size(); ++n)
        if([[NSString alloc] initWithBytes:s.data() length:s.size()-n encoding:NSUTF8StringEncoding]) return true;
    return false;
}
}

void archive(Job& job) {
    Container zip(job.path);
    auto& files=zip.files;
    string media;
    std::map<string,int> imageSlide;
    if(files.contains("word/document.xml")) {
        media="word/media/";
        for(auto& [name,_]:files) {
            if(name!="word/document.xml" && name!="word/footnotes.xml" && name!="word/endnotes.xml" &&
               !name.starts_with("word/header") && !name.starts_with("word/footer")) continue;
            passages(job,body(zip.read(name)),{{"source","document"},{"part",name}});
        }
    } else if(files.contains("ppt/presentation.xml")) {
        media="ppt/media/";
        int slide=0;
        for(auto& name:zip.numbered("ppt/slides/slide")) {
            ++slide;
            passages(job,body(zip.read(name)),{{"source","document"},{"slide",slide},{"part",name}});
            auto rel="ppt/slides/_rels/"+std::filesystem::path(name).filename().string()+".rels";
            if(files.contains(rel)) {
                auto r=parse(zip.read(rel));
                visit(xmlDocGetRootElement(r.get()),[&](xmlNode* n){
                    auto target=attr(n,"Target");
                    if(target.starts_with("../media/")) imageSlide.try_emplace("ppt/"+target.substr(3),slide);
                });
            }
        }
    } else if(files.contains("xl/workbook.xml")) {
        media="xl/media/";
        spreadsheet(zip,job);
    } else if(files.contains("content.xml") && files.contains("META-INF/manifest.xml")) {
        media="Pictures/";
        passages(job,body(zip.read("content.xml")),{{"source","document"},{"part","content.xml"}});
    } else if(files.contains("META-INF/container.xml")) epub(zip,job);
    else throw std::runtime_error("Unrecognized document archive");
    if(!job.options.visual && !job.options.ocr) return;
    for(auto& [name,_]:files) if(name.starts_with(media)) @autoreleasepool {
        auto ext=ns(name).pathExtension.lowercaseString;
        if(media.empty() && ![@[@"jpg",@"jpeg",@"png",@"webp",@"gif",@"tiff",@"bmp",@"avif"] containsObject:ext])
            continue;
        job.runStage("document_image",[&]{
            auto bytes=zip.read(name);
            auto image=decodeImage({reinterpret_cast<const uint8_t*>(bytes.data()),bytes.size()});
            if(!image.value) throw std::runtime_error("Unreadable embedded image");
            Json src={{"source","document_image"},{"part",name}};
            if(imageSlide.contains(name)) src["slide"]=imageSlide.at(name);
            job.documentImage(image.value,std::move(src));
        });
    }
}

bool documentFile(Job& job,string_view head) {
    NSString* ext=ns(job.path).pathExtension.lowercaseString;
    bool rich=head.starts_with("{\\rtf");
    bool legacy=head.starts_with("\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1") && [ext isEqual:@"doc"];
    bool utf16=head.starts_with("\xff\xfe") || head.starts_with("\xfe\xff");
    if(!legacy && !utf16 && !textlike(head)) return false;
    if(std::filesystem::file_size(job.path)>64*mib) throw std::runtime_error("Text document exceeds 64 MiB");
    NSData* data=[NSData dataWithContentsOfFile:ns(job.path) options:NSDataReadingMappedIfSafe error:nil];
    if(!data) throw std::runtime_error("Cannot open document");
    NSString* content=nil;
    if(rich || legacy) {
        NSDictionary* options=@{NSDocumentTypeDocumentAttribute:rich?NSRTFTextDocumentType:NSDocFormatTextDocumentType};
        content=[[NSAttributedString alloc] initWithData:data options:options documentAttributes:nil error:nil].string;
    } else {
        content=[[NSString alloc] initWithData:data encoding:utf16?NSUTF16StringEncoding:NSUTF8StringEncoding];
    }
    if(!content) throw std::runtime_error("Unreadable text document");
    auto text=utf8(content);
    auto lower=trim([content substringToIndex:std::min<NSUInteger>(content.length,256)]).lowercaseString;
    if([ext isEqual:@"htm"] || [ext isEqual:@"html"] || [lower hasPrefix:@"<!doctype html"] ||
       [lower hasPrefix:@"<html"]) text=body(text,true);
    else if([ext isEqual:@"xml"] || [lower hasPrefix:@"<?xml"]) text=body(text,false,true);
    passages(job,text,{{"source","document"}});
    return true;
}
}
