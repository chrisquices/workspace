#include "apple.hpp"
#include "job.hpp"
#import <Vision/Vision.h>
#import <ImageIO/ImageIO.h>
#import <CommonCrypto/CommonDigest.h>
#include <cmath>

namespace gm {
size_t sampleBudget(double seconds,int accuracy) {
    // Interpolate *counts*, so sampling density falls with duration. The last
    // row is a hard ceiling even for multi-hour recordings.
    struct Point {double duration; int limit[4];};
    static constexpr Point points[]={
        {0,{0,0,0,0}},{3,{3,9,24,60}},{30,{6,15,36,75}},{300,{20,45,90,165}},
        {1800,{60,120,240,450}},{3600,{90,180,360,600}}
    };
    for(size_t i=1; i<std::size(points); ++i) {
        auto& a=points[i-1]; auto& b=points[i];
        if(seconds<=b.duration) {
            double f=(seconds-a.duration)/(b.duration-a.duration);
            return size_t(std::max(1.,std::ceil(a.limit[accuracy]+f*(b.limit[accuracy]-a.limit[accuracy]))));
        }
    }
    return std::rbegin(points)[0].limit[accuracy];
}

namespace {
struct Source {
    CGImageSourceRef value;
    ~Source(){if(value) CFRelease(value);}
};

Image frame(CGImageSourceRef source,size_t n) {
    NSDictionary* opts=@{(id)kCGImageSourceCreateThumbnailFromImageAlways:@YES,
                         (id)kCGImageSourceCreateThumbnailWithTransform:@YES,
                         (id)kCGImageSourceThumbnailMaxPixelSize:@2304,
                         (id)kCGImageSourceShouldCacheImmediately:@YES};
    Image image(CGImageSourceCreateThumbnailAtIndex(source,n,(__bridge CFDictionaryRef)opts));
    if(!image.value || CGImageSourceGetStatusAtIndex(source,n)<0)
        throw std::runtime_error("Image decoding failed");
    return image;
}

// Sparse scans often have small words surrounded by a large white margin.
// Estimate the ink box on a downsampled page, then crop the original pixels.
Image inkRegion(CGImageRef input) {
    constexpr size_t side=384;
    const auto w=CGImageGetWidth(input),h=CGImageGetHeight(input);
    if(w<600 && h<600) return Image();
    auto rgba=thumbnail(input,side);
    size_t x0=side,y0=side,x1=0,y1=0;
    for(size_t y=0;y<side;++y) for(size_t x=0;x<side;++x) {
        auto* p=rgba.data()+4*(y*side+x);
        if(std::min({p[0],p[1],p[2]})>221) continue;
        x0=std::min(x0,x); y0=std::min(y0,y);
        x1=std::max(x1,x+1); y1=std::max(y1,y+1);
    }
    if(x1<=x0 || y1<=y0 || (x1-x0)*(y1-y0)>side*side/2) return Image();
    double sx=double(w)/side,sy=double(h)/side;
    auto box=CGRectMake(x0*sx,y0*sy,(x1-x0)*sx,(y1-y0)*sy);
    box=CGRectIntersection(CGRectMake(0,0,w,h),CGRectInset(box,-20,-20));
    return Image(CGImageCreateWithImageInRect(input,CGRectIntegral(box)));
}

string recognize(CGImageRef image,int accuracy) {
    auto crop=inkRegion(image);
    if(crop.value) image=crop.value;
    VNRecognizeTextRequest* request=[[VNRecognizeTextRequest alloc] init];
    request.recognitionLevel=accuracy==0?VNRequestTextRecognitionLevelFast:VNRequestTextRecognitionLevelAccurate;
    request.recognitionLanguages=@[@"en-US"];
    request.usesLanguageCorrection=YES;
    auto handler=[[VNImageRequestHandler alloc] initWithCGImage:image options:@{}];
    NSError* error=nil;
    if(![handler performRequests:@[request] error:&error]) {
        // A headless caller may have no GPU/ANE access.
        #pragma clang diagnostic push
        #pragma clang diagnostic ignored "-Wdeprecated-declarations"
        request.usesCPUOnly=YES;
        #pragma clang diagnostic pop
        handler=[[VNImageRequestHandler alloc] initWithCGImage:image options:@{}];
        if(![handler performRequests:@[request] error:&error])
            throw std::runtime_error(error?"Vision OCR failed: "+utf8(error.localizedDescription):"Vision OCR is unavailable");
    }
    string text;
    for(VNRecognizedTextObservation* box in request.results) {
        auto top=[box topCandidates:1].firstObject;
        if(top.confidence<0.4f || !top.string.length) continue;
        if(!text.empty()) text+='\n';
        text+=utf8(top.string);
        if(text.size()>512*1024) throw std::runtime_error("OCR result exceeds the page limit");
    }
    return text;
}

bool nearlySame(const vector<uint8_t>& a,const vector<uint8_t>& b,int accuracy) {
    if(a.size()!=b.size() || a.empty()) return false;
    size_t difference=0, changed=0;
    for(size_t i=0;i<a.size();++i) {
        int d=std::abs(int(a[i])-int(b[i]));
        difference+=d;
        changed+=d>24;
    }
    constexpr double tolerance[]={2.2,1.2,.65,.25};
    return difference<=tolerance[accuracy]*a.size() && changed*1000<=a.size();
}

double delay(CGImageSourceRef src,size_t index) {
    NSDictionary* options=CFBridgingRelease(CGImageSourceCopyPropertiesAtIndex(src,index,nullptr));
    for(NSString* key in @[@"{GIF}",@"{PNG}",@"{WebP}",@"{HEICS}"]) {
        NSDictionary* properties=options[key];
        NSNumber* n=properties[@"UnclampedDelayTime"]?:properties[@"DelayTime"];
        if(n.doubleValue>0 && std::isfinite(n.doubleValue)) return std::clamp(n.doubleValue,.001,86400.);
    }
    return .1;
}
}

Image decodeImage(Bytes bytes) {
    auto data=CFDataCreateWithBytesNoCopy(nullptr,bytes.data(),bytes.size(),kCFAllocatorNull);
    if(!data) throw std::bad_alloc();
    Source src{CGImageSourceCreateWithData(data,nullptr)};
    CFRelease(data);
    if(!src.value || !CGImageSourceGetCount(src.value)) return Image();
    return frame(src.value,0);
}

Image rgbImage(const uint8_t* data,size_t width,size_t height,size_t stride) {
    auto bytes=CFDataCreate(nullptr,data,stride*height);
    if(!bytes) throw std::bad_alloc();
    auto provider=CGDataProviderCreateWithCFData(bytes);
    auto space=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
    Image result(CGImageCreate(width,height,8,24,stride,space,kCGImageAlphaNone,
                               provider,nullptr,false,kCGRenderingIntentDefault));
    CGColorSpaceRelease(space);
    CGDataProviderRelease(provider);
    CFRelease(bytes);
    if(!result.value) throw std::runtime_error("Cannot create frame");
    return result;
}

vector<uint8_t> thumbnail(CGImageRef image,size_t side) {
    vector<uint8_t> data(side*side*4,255);
    auto space=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
    auto ctx=CGBitmapContextCreate(data.data(),side,side,8,side*4,space,
                                   uint32_t(kCGImageAlphaPremultipliedLast)|kCGBitmapByteOrder32Big);
    CGColorSpaceRelease(space);
    if(!ctx) throw std::bad_alloc();
    CGContextSetInterpolationQuality(ctx,kCGInterpolationHigh);
    CGContextDrawImage(ctx,CGRectMake(0,0,side,side),image);
    CGContextRelease(ctx);
    return data;
}

void Job::picture(CGImageRef image,Json source,bool isTimeline,bool recognizeText,bool visual) {
    @autoreleasepool {
        if(!image) throw std::runtime_error("Missing image");
        if(!options.visual && !options.ocr) return;
        if(isTimeline) {
            auto key=thumbnail(image,96);
            if(nearlySame(previous,key,options.accuracy)) return;
            previous=std::move(key);
        }
        if(visual && options.visual) {
            constexpr size_t side=336, plane=side*side;
            auto rgba=thumbnail(image,side);
            Floats pixels(plane*3);
            for(size_t i=0;i<plane;++i)
                for(size_t c=0;c<3;++c) pixels[c*plane+i]=rgba[4*i+c]/127.5f-1.f;
            record(Space::Visual,source,network.picture(pixels));
        }
        if(options.ocr && recognizeText) runStage("ocr",[&]{
            auto text=recognize(image,options.accuracy);
            if(!text.empty() && (!isTimeline || text!=previousOCR)) {
                if(isTimeline) previousOCR=text;
                source["from"]=source["source"];
                source["source"]="ocr";
                defer(std::move(text),std::move(source));
            }
        });
    }
}

void Job::documentImage(CGImageRef image,Json source) {
    if(!image || (!options.visual && !options.ocr)) return;
    size_t w=CGImageGetWidth(image), h=CGImageGetHeight(image);
    if(std::min(w,h)<48 || w*h<16384) return;
    auto sample=thumbnail(image,64);
    unsigned char digest[CC_SHA256_DIGEST_LENGTH];
    CC_SHA256(sample.data(),CC_LONG(sample.size()),digest);
    if(!seenImages.insert(string(reinterpret_cast<char*>(digest),sizeof(digest))).second) return;
    picture(image,std::move(source));
}

bool imageFile(Job& job) {
    NSURL* url=[NSURL fileURLWithPath:ns(job.path)];
    Source src{CGImageSourceCreateWithURL((__bridge CFURLRef)url,nullptr)};
    if(!src.value) return false;
    NSString* type=(__bridge NSString*)CGImageSourceGetType(src.value);
    if(!type || [type isEqualToString:@"com.adobe.pdf"]) return false;
    auto count=CGImageSourceGetCount(src.value);
    if(!count) return false;
    if(!job.options.visual && !job.options.ocr) return true;
    if(count>500000) throw std::runtime_error("Too many image frames");
    bool animated=count>1 && ([type hasSuffix:@"gif"] || [type hasSuffix:@"webp"] ||
                   [type hasSuffix:@"png"] || [type containsString:@"sequence"]);
    if(!animated) {
        bool pages=[type hasSuffix:@"tiff"];
        for(size_t i=0;i<(pages?count:1);++i) @autoreleasepool {
            auto image=frame(src.value,pages ? i : CGImageSourceGetPrimaryImageIndex(src.value));
            Json source={{"source","image"}};
            if(pages) source["page"]=i+1;
            job.picture(image.value,source);
        }
        return true;
    }
    vector<double> starts;
    double total=0;
    for(size_t i=0;i<count;++i) @autoreleasepool {
        starts.push_back(total);
        total+=delay(src.value,i);
    }
    size_t budget=std::min(count,sampleBudget(total,job.options.accuracy));
    size_t last=count;
    for(size_t i=0;i<budget;++i) @autoreleasepool {
        double t=total*(i+.5)/budget;
        size_t index=budget==count?i:size_t(std::upper_bound(starts.begin(),starts.end(),t)-starts.begin()-1);
        if(index==last) continue;
        last=index;
        auto image=frame(src.value,index);
        job.picture(image.value,{{"source","frame"},{"frame",index},{"start_ms",llround(starts[index]*1000)},
                                 {"end_ms",llround((index+1<count?starts[index+1]:total)*1000)}},true);
    }
    return true;
}
}
