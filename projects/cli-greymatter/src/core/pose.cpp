#include "pose.hpp"
#include <algorithm>
#include <cmath>
#include <numeric>

namespace gm {
namespace {
// All geometry is in top-left, EXIF-oriented image coordinates.
struct Raster {
    int w,h;
    vector<uint8_t> rgba;
    explicit Raster(CGImageRef image) {
        auto width=CGImageGetWidth(image),height=CGImageGetHeight(image);
        const double scale=std::min(1.,1440./std::max(width,height));
        w=std::max(1,int(std::lround(width*scale)));
        h=std::max(1,int(std::lround(height*scale)));
        rgba.resize(w*h*4);
        auto color=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
        auto ctx=CGBitmapContextCreate(rgba.data(),w,h,8,w*4,color,
                                       uint32_t(kCGImageAlphaPremultipliedLast)|kCGBitmapByteOrder32Big);
        CGColorSpaceRelease(color);
        if(!ctx) throw std::bad_alloc();
        auto frame=CGRectMake(0,0,w,h);
        CGContextSetRGBFillColor(ctx,200./255,200./255,200./255,1);
        CGContextFillRect(ctx,frame);
        CGContextSetInterpolationQuality(ctx,kCGInterpolationHigh);
        CGContextDrawImage(ctx,frame,image);
        CGContextRelease(ctx);
    }
};

float width(Box b) { return b.right-b.left; }
float height(Box b) { return b.bottom-b.top; }
float area(Box b) { return width(b)*height(b); }

// A full-body box and a partial crop can both survive detector suppression.
// In a crowd, overlapping boxes alone do not imply the same person.
bool samePerson(const Person& a,const Person& b) {
    auto x=a.box,y=b.box;
    float w=std::min(x.right,y.right)-std::max(x.left,y.left);
    float h=std::min(x.bottom,y.bottom)-std::max(x.top,y.top);
    if(w<=0 || h<=0 || w*h<.68f*std::min(area(x),area(y))) return false;
    float scale=std::min(std::max(width(x),height(x)),std::max(width(y),height(y)));
    int shared=0,close=0;
    for(size_t k=5;k<a.joints.size();++k) {
        auto p=a.joints[k],q=b.joints[k];
        if(std::min(p.score,q.score)<=.30f) continue;
        ++shared;
        close+=std::hypot(p.x-q.x,p.y-q.y)<.075f*scale;
    }
    return shared>=4 && close*3>=shared*2;
}

struct View {
    const Raster& image;
    int rotation,w,h;
    View(const Raster& source,int angle):image(source),rotation(angle),
        w(angle%2?source.h:source.w),h(angle%2?source.w:source.h) {}

    Box project(Box b) const {
        float W=image.w,H=image.h;
        switch(rotation) {
            case 1:return {b.top,W-b.right,b.bottom,W-b.left};
            case 2:return {W-b.right,H-b.bottom,W-b.left,H-b.top};
            case 3:return {H-b.bottom,b.left,H-b.top,b.right};
            default:return b;
        }
    }
    Joint restore(Joint p) const {
        switch(rotation) {
            case 1:return {image.w-p.y,p.x,p.score};
            case 2:return {image.w-p.x,image.h-p.y,p.score};
            case 3:return {p.y,image.h-p.x,p.score};
            default:return p;
        }
    }
    Box restore(Box b) const {
        auto a=restore(Joint{b.left,b.top,0}),z=restore(Joint{b.right,b.bottom,0});
        return {std::min(a.x,z.x),std::min(a.y,z.y),std::max(a.x,z.x),std::max(a.y,z.y)};
    }
    float pixel(int x,int y,int c) const {
        int i=0;
        switch(rotation) {
            case 1:i=x*image.w+(image.w-1-y);break;
            case 2:i=(image.h-1-y)*image.w+(image.w-1-x);break;
            case 3:i=(image.h-1-x)*image.w+y;break;
            default:i=y*image.w+x;
        }
        return image.rgba[4*i+c];
    }
    float sample(float x,float y,int c) const {
        if(x<-.5f || y<-.5f || x>=w-.5f || y>=h-.5f) return 0;
        x=std::max(0.f,x); y=std::max(0.f,y);
        int u=x,v=y,r=std::min(u+1,w-1),b=std::min(v+1,h-1);
        auto top=pixel(u,v,c)+(pixel(r,v,c)-pixel(u,v,c))*(x-u);
        auto bottom=pixel(u,b,c)+(pixel(r,b,c)-pixel(u,b,c))*(x-u);
        return top+(bottom-top)*(y-v);
    }
    void validate(Joint& p) const {
        if(!std::isfinite(p.x) || !std::isfinite(p.y) || !std::isfinite(p.score))
            throw std::runtime_error("Invalid body landmark.");
        if(p.x<0 || p.y<0 || p.x>w || p.y>h) p.score=0;
    }
};

vector<Box> detect(Network& net,const View& view) {
    const float scale=640.f/std::max(view.w,view.h);
    int w=std::max(1,int(std::lround(view.w*scale)));
    int h=std::max(1,int(std::lround(view.h*scale)));
    Floats pixels(3*640*640,114);
    for(int y=0;y<h;++y) for(int x=0;x<w;++x) for(int c=0;c<3;++c)
        pixels[(c*640+y)*640+x]=std::round(view.sample((x+.5f)*view.w/w-.5f,(y+.5f)*view.h/h-.5f,2-c));
    auto boxes=net.detect(pixels);
    vector<Box> people;
    for(size_t i=0;i<boxes.size();i+=5) {
        if(boxes[i+4]<.28f) continue;
        auto x=[&](int n){return std::clamp(boxes[i+n]/scale,0.f,float(view.w));};
        auto y=[&](int n){return std::clamp(boxes[i+n]/scale,0.f,float(view.h));};
        Box b{x(0),y(1),x(2),y(3)};
        if(!(width(b)>=10 && height(b)>=10)) continue;
        people.push_back(view.restore(b));
    }
    return people;
}

struct Crop {
    float span,x0,y0;
    Crop(Box box,float expand):span(std::max(width(box)/.75f,height(box))*expand),
        x0((box.left+box.right)*.5f-span*.375f),y0((box.top+box.bottom-span)*.5f) {}
    Floats input(const View& view,bool mirror) const {
        constexpr float mean[]={123.675f,116.28f,103.53f},sd[]={58.395f,57.12f,57.375f};
        const int w=mirror?192:288,h=mirror?256:384;
        Floats pixels((mirror?2:1)*3*w*h);
        for(int y=0;y<h;++y) for(int x=0;x<w;++x) {
            float u=x0+span*.75f*(mirror?float(x)/(w-1):(x+.5f)/w)-(mirror?0:.5f);
            float v=y0+span*(mirror?float(y)/(h-1):(y+.5f)/h)-(mirror?0:.5f);
            for(int c=0;c<3;++c) {
                float value=(std::floor(view.sample(u,v,c))-mean[c])/sd[c];
                pixels[(c*h+y)*w+x]=value;
                if(mirror) pixels[((3+c)*h+y)*w+w-1-x]=value;
            }
        }
        return pixels;
    }
};

// V3 subpixel refinement: evaluate the smoothed log heatmap only at the
// nine samples needed to fit the local quadratic around the strongest peak.
Joint decode(const float* heat,const Crop& crop) {
    constexpr int w=48,h=64;
    int peak=int(std::max_element(heat,heat+w*h)-heat);
    int x=peak%w,y=peak/w;
    static const auto filter=[]{
        std::array<double,11> values{};
        for(int i=-5;i<=5;++i) values[i+5]=std::exp(-.5*i*i/(1.7*1.7));
        double sum=std::accumulate(values.begin(),values.end(),0.);
        for(auto& v:values) v/=sum;
        return values;
    }();
    auto logPeak=[&](int dx,int dy) {
        int u=std::clamp(x+dx,0,w-1),v=std::clamp(y+dy,0,h-1);
        double sum=0;
        for(int j=std::max(0,v-5);j<=std::min(h-1,v+5);++j)
            for(int i=std::max(0,u-5);i<=std::min(w-1,u+5);++i)
                sum+=filter[j-v+5]*filter[i-u+5]*heat[j*w+i];
        return std::log(std::max(sum,1e-6));
    };
    auto center=logPeak(0,0),left=logPeak(-1,0),right=logPeak(1,0),up=logPeak(0,-1),down=logPeak(0,1);
    double xx=right+left-2*center,yy=down+up-2*center;
    double xy=(logPeak(1,1)-logPeak(-1,1)-logPeak(1,-1)+logPeak(-1,-1))*.25;
    double dx=(right-left)*.5,dy=(down-up)*.5,det=xx*yy-xy*xy;
    float px=x,py=y;
    if(xx<0 && det>1e-6) {
        px+=std::clamp((xy*dy-yy*dx)/det,-1.,1.);
        py+=std::clamp((xy*dx-xx*dy)/det,-1.,1.);
    }
    return {crop.x0+px*crop.span*.75f/47,crop.y0+py*crop.span/63,std::clamp(heat[peak],0.f,1.f)};
}

struct Estimate {
    Skeleton joints;
    float quality=0;
    int visible=0;
};

Estimate estimate(Network& network,const View& view,Box box) {
    constexpr int swap[]={0,2,1,4,3,6,5,8,7,10,9,12,11,14,13,16,15};
    constexpr int plane=48*64;
    Crop vit(box,1.25f),dw(box,1.23f);
    auto pixels=vit.input(view,true);
    auto maps=network.poseHeat(pixels);
    if(!std::all_of(maps.begin(),maps.end(),[](float v){return std::isfinite(v);}))
        throw std::runtime_error("Invalid ViTPose heatmaps.");
    pixels=dw.input(view,false);
    auto [u,v]=network.poseRefinement(pixels);
    Estimate result;
    for(int k=0;k<17;++k) {
        auto heat=maps.data()+k*plane;
        auto other=maps.data()+(17+swap[k])*plane;
        for(int y=0;y<64;++y) for(int x=0;x<48;++x)
            heat[y*48+x]=(heat[y*48+x]+other[y*48+47-x])*.5f;
        auto p=decode(heat,vit);
        auto ux=u.begin()+k*576,vy=v.begin()+k*768;
        auto x=std::max_element(ux,ux+576),y=std::max_element(vy,vy+768);
        Joint q{dw.x0+(x-ux)*dw.span/768,dw.y0+(y-vy)*dw.span/768,
                std::clamp(std::min(*x,*y),0.f,1.f)};
        view.validate(p); view.validate(q);
        float gap=std::hypot(p.x-q.x,p.y-q.y)/(.075f*std::max(width(box),height(box)));
        float agree=std::exp(-gap*gap),a=p.score,b=q.score;
        float weight=b*agree/(1.6f*a+b*agree+1e-6f);
        Joint joint{p.x+(q.x-p.x)*weight,p.y+(q.y-p.y)*weight,
                    a*(.83f+.17f*agree)+.16f*agree*b*(1-a)};
        if(a<.21f && b>.38f) joint={q.x,q.y,b*.78f};
        if(k>=5) {
            result.quality+=std::min(joint.score,.8f)+.12f*agree*b;
            result.visible+=joint.score>.35f;
        }
        result.joints[k]=view.restore(joint);
    }
    return result;
}
}

Pose locatePeople(Network& net,CGImageRef image) {
    Raster raster(image);
    Pose result{raster.w,raster.h,{}};
    View normal(raster,0);
    auto boxes=detect(net,normal);
    // Retry missed sideways figures, but never invent a full-frame person.
    for(int angle:{1,3,2}) {
        if(!boxes.empty()) break;
        boxes=detect(net,View(raster,angle));
    }
    // Prefer the uncropped estimate when two boxes describe the same pose.
    std::stable_sort(boxes.begin(),boxes.end(),[](Box a,Box b){return area(a)>area(b);});
    for(auto box:boxes) {
        auto best=estimate(net,normal,box);
        if(best.visible<8 || width(box)>.92f*height(box)) {
            for(int angle:{1,3,2}) {
                if(angle==2 && best.quality>7) break;
                View rotated(raster,angle);
                auto updated=estimate(net,rotated,rotated.project(box));
                if(updated.quality>=best.quality+.35f) best=updated;
            }
        }
        Person candidate{box,best.joints};
        if(std::none_of(result.people.begin(),result.people.end(),[&](const Person& p) {
            return samePerson(p,candidate);
        })) result.people.push_back(candidate);
    }
    std::stable_sort(result.people.begin(),result.people.end(),[](const auto& a,const auto& b) {
        return a.box.left+a.box.right<b.box.left+b.box.right;
    });
    if(!net.warm) net.release();
    return result;
}
}
