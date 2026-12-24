#include <metal_stdlib>
using namespace metal;

// One SIMD group per token or attention row. Coordinates are in half elements.
constant uint rows=577, width=1024, stride=584;
kernel void normalizeRows(device const half* x [[buffer(0)]],device half* y [[buffer(1)]],
                          device const half* w [[buffer(2)]],uint id [[thread_position_in_grid]]) {
    uint lane=id%32, base=(id/32)*width;
    float sum=0;
    for(uint k=lane;k<width;k+=32) sum+=float(x[base+k]);
    float mean=simd_sum(sum)/width;
    float var=0;
    for(uint k=lane;k<width;k+=32) { float v=float(x[base+k])-mean;var+=v*v; }
    float inv=rsqrt(simd_sum(var)/width+1e-5f);
    for(uint k=lane;k<width;k+=32)
        y[base+k]=half((float(x[base+k])-mean)*inv*float(w[k])+float(w[k+width]));
}

kernel void heads(device const half2* x [[buffer(0)]],device half2* y [[buffer(1)]],
                  device const half2* w [[buffer(2)]],device const half2* angles [[buffer(3)]],
                  uint i [[thread_position_in_grid]]) {
    uint row=i/512, j=i%512, t=((j/32)*rows+row)*32+(j%32);
    half2 c=angles[row*32+(j%32)], s=angles[(row+rows)*32+(j%32)];
    for(uint h=0;h<3;h++) {
        half2 a=x[row*1536+h*512+j]+w[h*512+j];
        if(h!=2) a=(a*c+half2(-a.y,a.x)*s)*half(0.353553390593);
        y[t+h*rows*512]=a;
    }
}

kernel void softmaxRows(device half* a [[buffer(0)]],uint i [[thread_position_in_grid]]) {
    uint base=i/32*stride, lane=i%32;
    float peak=-INFINITY;
    for(uint k=lane;k<rows;k+=32) peak=max(peak,float(a[base+k]));
    peak=simd_max(peak);
    float total=0;
    for(uint k=lane;k<rows;k+=32) total+=exp(float(a[base+k])-peak);
    float scale=1.f/simd_sum(total);
    for(uint k=lane;k<rows;k+=32) a[base+k]=half(exp(float(a[base+k])-peak)*scale);
}

kernel void joinHeads(device const half* x [[buffer(0)]],device half* y [[buffer(1)]],
                      uint i [[thread_position_in_grid]]) {
    uint j=i%width;
    y[i]=x[((j/64)*rows+i/width)*64+j%64];
}

kernel void residual(device half* x [[buffer(0)]],device const half* y [[buffer(1)]],
                     device const half* bias [[buffer(2)]],uint i [[thread_position_in_grid]]) {
    x[i]+=y[i]+bias[i%width];
}

kernel void gelu(device half* x [[buffer(0)]],device const half* bias [[buffer(1)]],
                 uint i [[thread_position_in_grid]]) {
    float a=float(x[i]+bias[i%4096]);
    float u=1.f/(1.f+.2316419f*abs(a));
    float p=.3989422804f*exp(-.5f*a*a)*u*(.319381530f+u*(-.356563782f+u*(1.781477937f+u*(-1.821255978f+1.330274429f*u))));
    x[i]=half(a*(a<0?p:1.f-p));
}
