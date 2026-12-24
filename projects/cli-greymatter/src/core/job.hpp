#pragma once
#include "core.hpp"
#include <functional>
#include <optional>
#include <unordered_set>
#include <CoreGraphics/CoreGraphics.h>

namespace gm {
struct Image {
    CGImageRef value;
    explicit Image(CGImageRef owned=nullptr):value(owned){}
    Image(const Image&)=delete;
    Image& operator=(const Image&)=delete;
    Image(Image&& other) noexcept:value(std::exchange(other.value,nullptr)){}
    ~Image(){if(value) CGImageRelease(value);}
};

struct Job {
    const Options& options;
    Network& network;
    string id, path;
    Json counts = Json::object();
    int failures=0;
    size_t records=0;
    explicit Job(const Options& o, Network& n, string i, string p)
        :options(o),network(n),id(std::move(i)),path(std::move(p)){}
    void process();
    void warn(string_view stage, string_view message);
    void record(Space space, Json origin, Floats features);
    void text(string_view value, Json origin);
    void defer(string value, Json origin);
    bool needsFlush() const {return buffered>=2*1024*1024 || pending.size()>=4096;}
    void flush();
    void picture(CGImageRef image, Json source, bool isTimeline=false, bool recognize=true, bool visual=true);
    void documentImage(CGImageRef image, Json source);
    void runStage(const char* stage,const std::function<void()>& action);
    void finish();
private:
    struct Queued {string value; Json origin;};
    vector<Queued> pending;
    size_t buffered=0;
    vector<uint8_t> previous;
    std::unordered_set<string> seenImages;
    string previousOCR;
};

size_t sampleBudget(double seconds,int accuracy);
Image decodeImage(Bytes bytes);
Image rgbImage(const uint8_t* data,size_t width,size_t height,size_t stride);
vector<uint8_t> thumbnail(CGImageRef image,size_t side);
bool imageFile(Job& job);
void mediaFile(Job& job);
bool documentFile(Job& job, string_view prefix);
void pdf(Job& job);
void archive(Job& job);
}
