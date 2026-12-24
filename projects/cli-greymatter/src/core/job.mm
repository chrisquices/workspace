#include "apple.hpp"
#include "job.hpp"
#include <fstream>
#include <iostream>
#include <sys/stat.h>

namespace gm {
void Job::warn(string_view stage,string_view message) {
    ++failures;
    if(failures<=20) emitError({{"id","processing-error"},{"file_id",id},{"stage",stage},{"message",message}});
}

void Job::runStage(const char* stage,const std::function<void()>& action) {
    try { action(); }
    catch(const OutputError&) { throw; }
    catch(const std::bad_alloc&) { throw; }
    catch(const std::exception& e) { warn(stage,e.what()); }
}

void Job::record(Space space,Json origin,Floats features) {
    origin["type"]="embedding";
    origin["id"]=id;
    origin["index"]=records;
    embed(origin,space,std::move(features));
    auto key=origin.at("source").get<string>();
    emit(std::move(origin));
    counts[key]=counts.value(key,0)+1;
    ++records;
}

void Job::text(string_view value,Json origin) {
    if(value.empty()) return;
    auto pieces=chunks(value);
    size_t i=0;
    for(auto& p:pieces) {
        origin["chunk"]=i++;
        if(!options.vectorsOnly) origin["text"]=std::move(p.text);
        record(Space::Text,origin,network.words(Space::Text,std::move(p.ids)));
    }
}

// Keep the visual encoder hot between frames. Drain pending OCR and transcript
// fragments in bounded groups, so language inference can reuse one mapping.
void Job::defer(string value,Json origin) {
    if(value.empty()) return;
    buffered+=value.size();
    pending.push_back({std::move(value),std::move(origin)});
    if(needsFlush() && pending.back().origin.at("source")!="speech") flush();
}

void Job::flush() {
    auto work=std::exchange(pending,{});
    buffered=0;
    for(auto& item:work) @autoreleasepool {
        runStage("text",[&]{
            @try { text(item.value,std::move(item.origin)); }
            @catch(NSException* e) { warn("text",utf8(e.reason)); }
        });
    }
}

void Job::process() {
    struct stat st{};
    if(path.empty() || path.find('\0')!=string::npos || lstat(path.c_str(),&st)!=0 || !S_ISREG(st.st_mode))
        throw std::runtime_error("Expected a readable local regular file");
    if(!st.st_size) throw std::runtime_error("Empty file");
    std::ifstream file(path,std::ios::binary);
    if(!file) throw std::runtime_error("Cannot open input");
    string head(8192,'\0');
    file.read(head.data(),head.size());
    head.resize(file.gcount());
    if(head.find("%PDF-")<1024) pdf(*this);
    else if(head.starts_with("PK\x03\x04")) archive(*this);
    else if(!imageFile(*this) && !documentFile(*this,head)) mediaFile(*this);
}

void Job::finish() {
    runStage("text",[this]{flush();});
    auto status=failures ? (records?"partial":"error") : (records?"ok":"empty");
    emit({{"type","complete"},{"id",id},{"status",status},{"records",records},{"counts",counts},
          {"errors",failures},{"accuracy",Options::levels[options.accuracy]}});
}

int extract(const Options& options,const vector<string>& files) {
    Network net;
    size_t items=0;
    bool incomplete=false;
    auto handle=[&](string id,string path) {
        @autoreleasepool {
            Job job(options,net,std::move(id),std::move(path));
            @try {
                job.runStage("read",[&job]{job.process();});
            } @catch(NSException* e) {
                job.warn("read",utf8(e.reason));
            }
            job.finish();
            if(job.failures) incomplete=true;
            ++items;
        }
    };
    if(!options.stdinMode) {
        for(auto& path:files) {
            if(![[NSString alloc] initWithBytes:path.data() length:path.size() encoding:NSUTF8StringEncoding])
                throw Invalid("Paths must use UTF-8");
            handle(path,path);
        }
    } else {
        string line;
        while(true) {
            line.clear();
            for(int c; (c=std::cin.get())!=EOF && c!='\n';) {
                if(line.size()>=65536) throw Invalid("Input record exceeds 64 KiB");
                line.push_back(char(c));
            }
            if(std::cin.bad()) throw std::runtime_error("Input stream failed");
            if(line.empty() && std::cin.eof()) break;
            auto req=Json::parse(line,nullptr,false);
            if(!req.is_object() || req.size()!=2 || !req.contains("id") || !req.at("id").is_string() ||
               req.at("id").get_ref<const string&>().empty() || req.at("id").get_ref<const string&>().size()>512 ||
               !req.contains("path") || !req.at("path").is_string())
                throw Invalid("Expected string id and path on input line "+std::to_string(items+1));
            handle(req.at("id"),req.at("path"));
        }
        if(!items) throw Invalid("Expected input on stdin");
    }
    return incomplete?3:0;
}
}
