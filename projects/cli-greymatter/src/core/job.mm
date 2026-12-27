#include "apple.hpp"
#include "job.hpp"
#include <fstream>
#include <sys/stat.h>

namespace gm {
void Job::warn(string_view stage,string_view message) {
    throw Invalid(string(stage)+": "+string(message));
}

void Job::runStage(const char* stage,const std::function<void()>& action) {
    try { action(); }
    catch(const Invalid&) { throw; }
    catch(const std::bad_alloc&) { throw; }
    catch(const std::exception& e) { warn(stage,e.what()); }
}

void Job::record(Space space,Json origin,Floats features) {
    data.add(space,origin.at("source").get_ref<const string&>(),std::move(features));
}

void Job::text(string_view value,Json origin) {
    for(auto& ids:chunks(value)) record(Space::Text,origin,network.words(Space::Text,std::move(ids)));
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
    if(options.body) {
        if(!imageFile(*this)) throw Invalid("Body indexing requires a supported static image.");
        flush();
        return;
    }
    string head(8192,'\0');
    file.read(head.data(),head.size());
    head.resize(file.gcount());
    if(head.find("%PDF-")<1024) pdf(*this);
    else if(head.starts_with("PK\x03\x04")) archive(*this);
    else if(!imageFile(*this) && !documentFile(*this,head)) mediaFile(*this);
    flush();
}

}
