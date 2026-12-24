#include "edit.hpp"
#include <cmath>

namespace mm {
namespace {
uint64_t be(string_view bytes) {
    uint64_t value=0;
    for (uint8_t b : bytes) value=(value<<8)|b;
    return value;
}

struct Segment {
    unsigned code;
    off_t start,end;
};

// Only parse the marker stream preceding SOS. The entire entropy-coded
// remainder, including all progressive scans and the trailer, is immutable.
vector<Segment> jpeg(int fd,off_t size) {
    if (size<4 || readAt(fd,0,2)!="\xff\xd8") writeError();
    off_t pos=2;
    vector<Segment> result;
    while (pos+4<=size && result.size()<100000) {
        auto h=readAt(fd,pos,4);
        if (uint8_t(h[0])!=0xff) writeError();
        auto code=uint8_t(h[1]);
        if (code==0xda) {result.push_back({code,pos,size});return result;}
        auto len=be(h.substr(2));
        if (len<2 || len>uint64_t(size-pos-2)) writeError();
        if (code==0xeb && len>=4 && readAt(fd,pos+4,2)=="JP")
            fieldError("unsupported_operation","metadata","JUMBF content credentials are read-only.");
        result.push_back({code,pos,pos+2+off_t(len)});
        pos+=2+off_t(len);
    }
    writeError();
}

string flac(const Input &file) {
    if (file.st.st_size<8 || readAt(file.fd,0,4)!="fLaC") writeError();
    off_t pos=4;
    string evidence;
    for (size_t n=0; n<100000 && pos+4<=file.st.st_size; ++n) {
        auto header=readAt(file.fd,pos,4);
        unsigned type=header[0]&127;
        auto len=off_t(be(header.substr(1)));
        pos+=4;
        if (len>file.st.st_size-pos || (!n && (type!=0 || len!=34))) writeError();
        // Only padding, Vorbis comments and PICTURE may be relocated/replaced.
        if (type!=1 && type!=4 && type!=6)
            evidence+=char(type)+digestRange(file.fd,pos,len);
        pos+=len;
        if (header[0]&128) {
            if (pos>=file.st.st_size) writeError();
            return sha256(evidence+digestRange(file.fd,pos,file.st.st_size-pos));
        }
    }
    writeError();
}

struct Atom {
    string kind;
    off_t body,end;
};
class Movie {
    int fd;
    bool hashing;
    size_t count=0;
    vector<Atom> media;
    set<string> changed,seen;
    map<string,vector<string>> retained;
    string evidence;
    vector<Atom> children(off_t start,off_t end) {
        if (start>end) writeError();
        vector<Atom> result;
        for (off_t pos=start;pos<end;) {
            if (++count>100000 || end-pos<8) writeError();
            auto h=readAt(fd,pos,8);
            auto size=be(h.substr(0,4));
            off_t head=8;
            if (size==1) {
                if (end-pos<16) writeError();
                size=be(readAt(fd,pos+8,8));
                head=16;
            } else if (!size) size=end-pos;
            if (size<uint64_t(head) || size>uint64_t(end-pos)) writeError();
            result.push_back({h.substr(4),pos+head,pos+off_t(size)});
            pos+=off_t(size);
        }
        return result;
    }
    void offsets(const Atom &box) {
        if (box.end-box.body<8) writeError();
        auto header=readAt(fd,box.body,8);
        auto n=be(header.substr(4));
        unsigned width=box.kind=="stco"?4:8;
        if (n>5000000 || n*width!=uint64_t(box.end-box.body-8)) writeError();
        if (!hashing) return;
        evidence+=header;
        for (uint64_t i=0;i<n;) {
            auto batch=std::min<uint64_t>(n-i,4096);
            auto data=readAt(fd,box.body+8+i*width,batch*width);
            string normalized;
            for (size_t j=0;j<batch;++j) {
                auto off=be(string_view(data).substr(j*width,width));
                auto it=std::upper_bound(media.begin(),media.end(),off,[](uint64_t p,const Atom &a){return p<uint64_t(a.body);});
                if (it==media.begin() || off>=uint64_t((--it)->end)) writeError();
                normalized+=std::to_string(it-media.begin())+":"+std::to_string(off-it->body)+",";
            }
            evidence+=sha256(normalized);
            i+=batch;
        }
    }
    void walk(const vector<Atom> &boxes,int depth) {
        if (depth>16) writeError();
        for (auto &box : boxes) {
            if (oneOf(box.kind,{"free","skip","wide"})) continue;
            if (oneOf(box.kind,{"moof","mvex","mfra","sidx","senc","sinf","pssh","cmov"}))
                fieldError("unsupported_operation","music","This MP4 layout cannot be verified.");
            if (box.kind=="uuid" && box.end-box.body>=16 &&
                readAt(fd,box.body,16)=="\xd8\xfe\xc3\xd6\x1b\x0e\x48\x3c\x92\x97\x58\x28\x87\x7e\xc4\x81")
                fieldError("unsupported_operation","metadata","C2PA manifests are read-only.");
            if (box.kind=="stsd") {
                for (auto &sample : children(box.body+8,box.end))
                    if (oneOf(sample.kind,{"encv","enca","encs","drms","drmi"}))
                        fieldError("unsupported_operation","music","Encrypted tracks are read-only.");
            }
            if (box.kind=="udta" || box.kind=="meta") {
                // TagLib may create a metadata parent. Preserve all non-tag
                // children, including chapters and proprietary user data.
                auto items=children(box.body+(box.kind=="meta"?4:0),box.end);
                if (box.kind=="meta") std::erase_if(items,[&](const Atom &a){
                    if (a.kind=="hdlr") {
                        if (a.end-a.body<12 || readAt(fd,a.body+8,4)!="mdir")
                            fieldError("unsupported_operation","music","Expected an iTunes metadata handler.");
                        return true;
                    }
                    if (a.kind!="ilst") return false;
                    // TagLib can reorder atom keys. Require the byte contents
                    // and occurrence order of every unselected key to survive.
                    for (auto &item : children(a.body,a.end)) {
                        if ((item.kind=="covr" || std::any_of(musicFields.begin(),musicFields.end(),
                            [&](auto &spec){return spec.atom==item.kind;})) && !seen.insert(item.kind).second)
                            fieldError("ambiguous_target","music");
                        if (hashing && !changed.contains(item.kind))
                            retained[item.kind].push_back(digestRange(fd,item.body,item.end-item.body));
                    }
                    return true;
                });
                walk(items,depth+1);
                continue;
            }
            evidence+=box.kind;
            if (oneOf(box.kind,{"moov","trak","mdia","minf","stbl","edts","tref","dinf"}))
                walk(children(box.body,box.end),depth+1);
            else if (box.kind=="stco" || box.kind=="co64") offsets(box);
            else if (hashing) evidence+=digestRange(fd,box.body,box.end-box.body);
        }
    }
public:
    Movie(int f,const Plan *plan=nullptr):fd(f),hashing(plan) {
        if (!plan) return;
        for (auto &spec : musicFields)
            if (plan->audio.at("fields").contains(spec.key)) changed.insert(spec.atom);
        if (plan->audio.contains("pictures")) changed.insert("covr");
    }
    string digest(off_t size) {
        auto roots=children(0,size);
        for (auto &atom : roots) if (atom.kind=="mdat") media.push_back(atom);
        if (media.empty()) writeError();
        walk(roots,0);
        for (auto &[key,digests] : retained)
            for (auto &digest : digests) evidence+=key+digest;
        return sha256(evidence);
    }
};

string imageHash(const J &raw) {
    for (auto &t : raw.at("exiftool"))
        if (str(t,"group")=="File" && str(t,"name")=="ImageDataHash") return str(t,"value");
    return {};
}

J invariantTags(const Evidence &ev,const Plan &p) {
    J result=J::object();
    for (auto &t : ev.raw().at("exiftool")) {
        auto name=str(t,"name"), group=str(t,"group"), key=group+":"+name;
        // The extension hint describes the open path. Staging is extensionless.
        bool selected=p.exif.contains(key) && !t.contains("object") &&
                      (!t.contains("language") || str(t,"language")=="x-default");
        if (key=="File:FileTypeExtension" || selected ||
            (key=="File:Comment" && p.jpegComments) || t.contains("keyword") ||
            group=="Composite" || oneOf(name,{"ImageDataHash","ExifByteOrder","XMPToolkit","CurrentIPTCDigest",
            "IPTCDigest","Padding","StripOffsets","TileOffsets","ThumbnailOffset","PreviewImageStart",
            "OtherImageStart","JpgFromRawStart","MPImageStart","SubIFDOffset","ExifOffset","InteropOffset"})) continue;
        J retained={{"value",t.at("value")}};
        for (auto k : {"id","object","language","rational","namespace_uri"})
            if (t.contains(k)) retained[k]=t.at(k);
        result[key].push_back(std::move(retained));
    }
    return result;
}

void checkTags(const Evidence &before,const Evidence &after,const Plan &plan) {
    auto old=invariantTags(before,plan), current=invariantTags(after,plan);
    // An EXIF writer may initialize required defaults for a new directory.
    // Existing resolution, color and version metadata must survive intact.
    for (auto key : {"ExifIFD:ExifVersion","ExifIFD:FlashpixVersion","ExifIFD:ComponentsConfiguration",
                     "IFD0:YCbCrPositioning","GPS:GPSVersionID","IPTC:ApplicationRecordVersion",
                     "IPTC:CodedCharacterSet","IFD0:XResolution","IFD0:YResolution","IFD0:ResolutionUnit"})
        if (!old.contains(key)) current.erase(key);
    if (!old.contains("ExifIFD:ColorSpace") && current.contains("ExifIFD:ColorSpace") &&
        current.at("ExifIFD:ColorSpace").at(0).at("value")=="65535") current.erase("ExifIFD:ColorSpace");
    // Deleting the last entry in a directory can remove its boilerplate.
    // Accept that only for the known defaults and a truly absent directory.
    set<string> groups;
    for (auto &tag : after.raw().at("exiftool")) groups.insert(str(tag,"group"));
    for (auto &[key,expected] : map<string,string>{
            {"ExifIFD:ExifVersion","0232"},{"ExifIFD:ComponentsConfiguration","1 2 3 0"},
            {"ExifIFD:ColorSpace","65535"},{"GPS:GPSVersionID","2 3 0 0"},
            {"IFD0:YCbCrPositioning","1"},{"IFD0:XResolution","1"},{"IFD0:YResolution","1"},
            {"IFD0:ResolutionUnit","1"},{"IPTC:ApplicationRecordVersion","2"}}) {
        const auto &entries=member(old,key);
        if (!groups.contains(key.substr(0,key.find(':'))) && entries.size()==1 &&
            str(entries.at(0),"value")==expected) old.erase(key);
    }
    if (old!=current) writeError();
}

void nativeMusic(const Evidence &before,const Evidence &after,const Plan &plan) {
    const J &a=before.raw().at("taglib"), &b=after.raw().at("taglib");
    J untouched=a.at("fields"), observed=b.at("fields");
    auto &planned=plan.audio.at("fields");
    set<string> replaced;
    for (auto &[key,v] : planned.items()) {
        untouched.erase(key);
        observed.erase(key);
        for (auto &spec : musicFields) if (spec.key==key) replaced.insert(spec.frame);
        if (before.format=="MP3" && key=="COMMENT") {
            // PropertyMap separates COMMENT:description keys. Check the
            // ordered native COMM frames including their language instead.
            for (auto *fields : {&untouched,&observed}) {
                for (auto it=fields->begin();it!=fields->end();)
                    if (it.key().starts_with("COMMENT:")) it=fields->erase(it);
                    else ++it;
            }
            auto old=a.value("comments",J::array());
            if (plan.audio.contains("remove_comment")) old.erase(plan.audio.at("remove_comment").get<size_t>());
            J desired=J::array();
            for (size_t i=0;i<v.size();++i) {
                J comment=i<old.size()?old[i]:J{{"language","eng"},{"description",""}};
                comment["value"]=v.at(i);
                desired.push_back(std::move(comment));
            }
            if (desired!=b.value("comments",J::array())) writeError();
            continue;
        }
        const auto &actual=member(b.at("fields"),key);
        if (v.empty()?(!actual.empty()):v!=actual) writeError();
    }
    if (untouched!=observed) writeError();
    for (auto k : {"ape","id3v1","version"}) if (member(a,k)!=member(b,k)) writeError();
    auto frames=[&](const J &tags){
        J list=J::array();
        for (auto &f : member(tags,"frames")) if (!replaced.contains(str(f,"id"))) list.push_back(f);
        return list;
    };
    if (frames(a)!=frames(b)) writeError();
    if (!planned.contains("COMMENT") && member(a,"comments")!=member(b,"comments")) writeError();
    auto &art=b.at("artwork");
    if (!plan.audio.contains("pictures")) {
        if (a.at("artwork")!=art) writeError();
        return;
    }
    auto &list=plan.audio.at("pictures");
    if (list.size()!=art.size()) writeError();
    for (size_t i=0;i<list.size();++i) {
        auto &item=list[i];
        if (item.contains("keep")) {
            if (a.at("artwork").at(item.at("keep").get<size_t>())!=art[i]) writeError();
        } else {
            for (auto k : {"sha256","size_bytes","width","height","type","description","mime_type"})
                if (item.contains(k) && item.at(k)!=member(art[i],k)) writeError();
        }
    }
}
}

void rewriteComments(int src,int dst,const J &values) {
    struct stat st{};
    if (fstat(src,&st)) writeError();
    auto segments=jpeg(src,st.st_size);
    writeAll(dst,"\xff\xd8");
    size_t pos=0;
    auto add=[&] {
        auto text=values.at(pos++).get<string>();
        if (text.size()>65533) limit("write");
        uint16_t n=text.size()+2;
        writeAll(dst,string("\xff\xfe",2)+char(n>>8)+char(n)+text);
    };
    for (auto &s : segments) {
        if (s.code==0xfe) {
            if (pos>=values.size()) writeError();
            if (values[pos].is_null()) ++pos;
            else if (values[pos].is_boolean()) {
                copyBytes(src,dst,s.start,s.end-s.start);
                ++pos;
            } else add();
        }
        else {
            if (s.code==0xda) while (pos<values.size()) add();
            copyBytes(src,dst,s.start,s.end-s.start);
        }
    }
}

void checkWriteLayout(const Input &file,Model &model) {
    try {
        if (oneOf(model.format,{"M4A","MP4"})) Movie(file.fd).digest(file.st.st_size);
        else if (model.format=="JPEG") jpeg(file.fd,file.st.st_size);
    }
    catch (const Error &e) {
        if (e.exit!=7 && e.exit!=8) throw;
        model.conflicts.insert(e.field=="metadata"?"protected":"unsupported_layout");
    }
}

string payloadDigest(const Input &f,const Evidence &ev,const Plan &plan) {
    auto size=f.st.st_size;
    if (ev.format=="FLAC") return flac(f);
    if (ev.format=="MP3") {
        off_t start=0;
        if (size>=10) {
            auto h=readAt(f.fd,0,10);
            if (h.starts_with("ID3")) {
                if ((h[3]!=3 && h[3]!=4) || h[5]!=0) fieldError("unsupported_operation","music");
                for (size_t i=6;i<10;++i) {
                    if (uint8_t(h[i])>127) writeError();
                    start=(start<<7)|uint8_t(h[i]);
                }
                start+=10;
            }
        }
        if (size-start<4 || uint8_t(readAt(f.fd,start,1)[0])!=255) writeError();
        return digestRange(f.fd,start,size-start);
    }
    if (ev.format=="M4A" || ev.format=="MP4") return Movie(f.fd,&plan).digest(size);
    string digest;
    if (ev.format=="PNG") {
        for (auto &c : ev.png.chunks)
            if (!oneOf(c.kind,{"iTXt","zTXt","tEXt"})) digest+=digestRange(f.fd,c.pos,12LL+c.size);
    } else if (ev.format=="JPEG") {
        bool exif=false,xmp=false,iptc=false;
        for (auto &[field,_] : plan.exif.items()) {
            if (field.starts_with("XMP-")) xmp=true;
            else if (field.starts_with("IPTC:")) iptc=true;
            else exif=true;
        }
        for (auto &s : jpeg(f.fd,size)) {
            if (s.code==0xfe && plan.jpegComments) continue;
            if (s.code==0xe1 || s.code==0xed) {
                auto prefix=readAt(f.fd,s.start+4,std::min<off_t>(s.end-s.start-4,40));
                if (s.code==0xe1 && ((exif && prefix.starts_with(string_view("Exif\0\0",6))) ||
                    (xmp && (prefix.starts_with("http://ns.adobe.com/xap/1.0/") ||
                             prefix.starts_with("http://ns.adobe.com/xmp/extension/"))))) continue;
                if (s.code==0xed && iptc && prefix.starts_with("Photoshop 3.0")) continue;
            }
            digest+=digestRange(f.fd,s.start,s.end-s.start);
        }
    } else if (ev.format=="TIFF" || ev.format=="WEBP") {
        digest=imageHash(ev.raw());
    }
    if (digest.empty()) writeError();
    return sha256(digest);
}

void checkRetained(const Evidence &before,const Evidence &after,const Model &original,
                   const Model &actual,const Plan &p) {
    if (before.format!=after.format || str(after.record,"status")!="ok") writeError();
    if (audioWriter(before.format)) nativeMusic(before,after,p);
    else {
        checkTags(before,after,p);
        for (auto &rule : registry()) {
            auto key=rule.field;
            auto x=lookup(p.expected,key),y=lookup(actual.data,key);
            if (!x || !y) {if (x!=y) writeError();continue;}
            if (*x==*y) continue;
            if (rule.type!="number" || !x->is_number() || !y->is_number() ||
                std::abs(x->get<double>()-y->get<double>())>1e-8) writeError();
        }
        for (auto &rule : registry()) if (p.affected.contains(rule.field)) {
            const auto &key=rule.field;
            if (!lookup(p.expected,key)) {
                if (actual.bindings.contains(key)) writeError();
            } else {
                if (!actual.bindings.contains(key) || actual.conflicts.contains(key)) writeError();
                const auto &observed=actual.bindings.at(key);
                if (!original.bindings.contains(key)) {
                    if (observed.size()!=1 || observed.front().native!=rule.sources.front()) writeError();
                } else {
                    const auto &bindings=original.bindings.at(key);
                    if (!std::equal(observed.begin(),observed.end(),bindings.begin(),bindings.end(),
                            [](auto &a,auto &b){return a.native==b.native;})) writeError();
                }
            }
        }
    }
    for (auto k : {"custom","image","comments","thumbnails","music","audio","video","subtitles","attachments"}) {
        auto a=member(p.expected,k), b=member(actual.data,k);
        // Attached pictures may shift later stream indices without changing playback.
        if (audioWriter(before.format) && oneOf(k,{"audio","video","subtitles","attachments"})) {
            for (auto *list : {&a,&b}) for (auto &track : *list) track.erase("index");
        }
        if (a!=b && !(a.empty() && b.empty())) writeError();
    }
    if (member(member(p.expected,"media"),"chapters")!=member(member(actual.data,"media"),"chapters")) writeError();
    for (auto &[path,wanted] : p.recipeChanges) {
        auto value=lookup(actual.data,path);
        if (!value || *value!=wanted) writeError();
    }
    for (auto pair : {std::pair{&original.recipe.text,&actual.recipe.text},
                      std::pair{&original.recipe.workflow,&actual.recipe.workflow}}) {
        auto &target=pair.first==&original.recipe.text?original.recipe.source:original.recipe.editor;
        if (target.native=="PNG" && p.png.contains(target.index)) {
            if (str(J{{"value",p.png.at(target.index)}},"value")!=*pair.second) writeError();
        } else if (p.exif.contains(target.native)) {
            if (str(p.exif,target.native)!=*pair.second) writeError();
        } else if (*pair.first!=*pair.second) writeError();
    }
}
}
