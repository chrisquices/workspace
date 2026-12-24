#include "apple.hpp"
#include "job.hpp"
#import <PDFKit/PDFKit.h>
#include <array>
#include <cmath>

namespace gm {
namespace {
// Track the graphics transform while scanning painting operators. Cropping
// the rendered page preserves masks and the PDF's own color interpretation.
struct Artwork {
    std::array<CGAffineTransform,128> stack{};
    std::array<CGRect,128> regions{};
    size_t depth=0, count=0, paths=0;
    bool incomplete=false;
    CGAffineTransform current=CGAffineTransformIdentity;
    void remember(CGRect box) {
        if(count==regions.size()) {incomplete=true;return;}
        auto rect=CGRectApplyAffineTransform(box,current);
        if(!std::isfinite(rect.origin.x) || !std::isfinite(rect.origin.y) ||
           !std::isfinite(rect.size.width) || !std::isfinite(rect.size.height)) return;
        if(std::min(rect.size.width,rect.size.height)<16) return;
        regions[count++]=rect;
    }

    static void paint(CGPDFScannerRef s,void* user) {
        auto& state=*static_cast<Artwork*>(user);
        const char* name=nullptr;
        if(!CGPDFScannerPopName(s,&name) || !name) return;
        auto object=CGPDFContentStreamGetResource(CGPDFScannerGetContentStream(s),"XObject",name);
        CGPDFStreamRef stream=nullptr;
        if(!object || !CGPDFObjectGetValue(object,kCGPDFObjectTypeStream,&stream)) return;
        auto d=CGPDFStreamGetDictionary(stream);
        const char* kind=nullptr;
        if(!d || !CGPDFDictionaryGetName(d,"Subtype",&kind)) return;
        if(!strcmp(kind,"Image")) state.remember(CGRectMake(0,0,1,1));
        else if(!strcmp(kind,"Form")) {
            CGPDFArrayRef bounds=nullptr;
            if(!CGPDFDictionaryGetArray(d,"BBox",&bounds)) return;
            CGPDFReal b[4];
            for(int i=0;i<4;++i) if(!CGPDFArrayGetNumber(bounds,i,&b[i])) return;
            CGRect box=CGRectMake(b[0],b[1],b[2]-b[0],b[3]-b[1]);
            CGPDFArrayRef matrix=nullptr;
            if(CGPDFDictionaryGetArray(d,"Matrix",&matrix)) {
                CGPDFReal m[6];
                for(int i=0;i<6;++i) if(!CGPDFArrayGetNumber(matrix,i,&m[i])) return;
                box=CGRectApplyAffineTransform(box,CGAffineTransformMake(m[0],m[1],m[2],m[3],m[4],m[5]));
            }
            state.remember(box);
        }
    }

    void scan(CGPDFPageRef page) {
        auto table=CGPDFOperatorTableCreate();
        if(!table) throw std::bad_alloc();
        CGPDFOperatorTableSetCallback(table,"q",[](CGPDFScannerRef,void* p) {
            auto& a=*static_cast<Artwork*>(p);
            if(a.depth<a.stack.size()) a.stack[a.depth]=a.current;
            else a.incomplete=true;
            ++a.depth;
        });
        CGPDFOperatorTableSetCallback(table,"Q",[](CGPDFScannerRef,void* p) {
            auto& a=*static_cast<Artwork*>(p);
            if(a.depth && --a.depth<a.stack.size()) a.current=a.stack[a.depth];
        });
        CGPDFOperatorTableSetCallback(table,"cm",[](CGPDFScannerRef scanner,void* p) {
            auto& a=*static_cast<Artwork*>(p);
            CGPDFReal m[6];
            for(int i=5;i>=0;--i) if(!CGPDFScannerPopNumber(scanner,&m[i])) return;
            a.current=CGAffineTransformConcat(CGAffineTransformMake(m[0],m[1],m[2],m[3],m[4],m[5]),a.current);
        });
        CGPDFOperatorTableSetCallback(table,"Do",paint);
        for(auto op:{"l","c","re","sh","BI"}) CGPDFOperatorTableSetCallback(table,op,[](CGPDFScannerRef,void* p){
            ++static_cast<Artwork*>(p)->paths;
        });
        auto stream=CGPDFContentStreamCreateWithPage(page);
        auto scanner=stream?CGPDFScannerCreate(stream,table,this):nullptr;
        if(scanner) {
            if(!CGPDFScannerScan(scanner)) incomplete=true;
            CGPDFScannerRelease(scanner);
        }
        if(stream) CGPDFContentStreamRelease(stream);
        CGPDFOperatorTableRelease(table);
    }
};

void pageContent(Job& job,PDFPage* page,size_t number) {
    if(!page || !page.pageRef) throw std::runtime_error("Unreadable PDF page");
    auto text=utf8(trim(page.string));
    if(!text.empty()) {
        if(text.size()>2*1024*1024) throw std::runtime_error("Excessive PDF page text");
        job.defer(text,{{"source","document"},{"page",number}});
    }
    if(!job.options.visual && !job.options.ocr) return;
    auto ref=page.pageRef;
    Artwork art;
    art.scan(ref);
    if(art.incomplete) job.warn("pdf","Incomplete artwork scan on page "+std::to_string(number));
    bool scan=text.empty();
    if(!scan && !art.count && art.paths<12) return;
    auto box=CGPDFPageGetBoxRect(ref,kCGPDFCropBox);
    double w=box.size.width,h=box.size.height;
    if(!std::isfinite(w) || !std::isfinite(h) || std::min(w,h)<=0)
        throw std::runtime_error("Invalid PDF crop box");
    if(CGPDFPageGetRotationAngle(ref)%180) std::swap(w,h);
    double scale=(job.options.ocr?2048.:1400.)/std::max(w,h);
    size_t width=std::max(1.,std::round(w*scale)),height=std::max(1.,std::round(h*scale));
    auto space=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
    auto ctx=CGBitmapContextCreate(nullptr,width,height,8,0,space,kCGImageAlphaPremultipliedLast);
    CGColorSpaceRelease(space);
    if(!ctx) throw std::bad_alloc();
    CGRect canvas=CGRectMake(0,0,width,height);
    auto native=CGPDFPageGetDrawingTransform(ref,kCGPDFCropBox,CGRectMake(0,0,w,h),0,false);
    auto transform=CGAffineTransformConcat(native,CGAffineTransformMakeScale(width/w,height/h));
    CGContextSetRGBFillColor(ctx,1,1,1,1);
    CGContextFillRect(ctx,canvas);
    CGContextConcatCTM(ctx,transform);
    CGContextDrawPDFPage(ctx,ref);
    Image rendered(CGBitmapContextCreateImage(ctx));
    CGContextRelease(ctx);
    if(!rendered.value) throw std::runtime_error("Unable to render PDF page");
    size_t regions=0;
    for(size_t i=0;i<art.count;++i) {
        auto box=CGRectIntersection(CGRectApplyAffineTransform(art.regions[i],transform),canvas);
        if(CGRectIsEmpty(box)) continue;
        if(box.size.width*box.size.height>=width*height*.90) {scan=true;continue;}
        box.origin.y=height-CGRectGetMaxY(box);
        Image part(CGImageCreateWithImageInRect(rendered.value,box));
        if(!part.value) continue;
        job.documentImage(part.value,{{"source","document_image"},{"page",number},{"image",++regions},
            {"region",{box.origin.x/width,box.origin.y/height,box.size.width/width,box.size.height/height}}});
    }
    if((scan && !regions) || art.paths>=12)
        job.picture(rendered.value,{{"source","page"},{"page",number}},false,text.empty());
}
}

void pdf(Job& job) {
    auto* doc=[[PDFDocument alloc] initWithURL:[NSURL fileURLWithPath:ns(job.path)]];
    if(!doc || doc.isLocked) throw std::runtime_error("Locked or invalid PDF");
    if(!doc.pageCount) throw std::runtime_error("PDF has no pages");
    for(NSUInteger i=0;i<doc.pageCount;i++) @autoreleasepool {
        job.runStage("pdf",[&]{pageContent(job,[doc pageAtIndex:i],i+1);});
    }
}
}
