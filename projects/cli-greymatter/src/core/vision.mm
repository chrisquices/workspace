#include "apple.hpp"
#include "vision.hpp"
#import <MetalPerformanceShaders/MetalPerformanceShaders.h>

namespace gm {
namespace {
using Buffer = id<MTLBuffer>;
using Pipeline = id<MTLComputePipelineState>;
constexpr size_t n=577, count=n*1024, bytes=count*2;
constexpr size_t MiB=1024*1024;

struct Stack {
    id<MTLDevice> gpu;
    id<MTLCommandQueue> queue;
    Buffer weights, constants, x, y, z, qkv, splits, scores, hidden;
    Pipeline norm, split, softmax, join, add, activate;
    MPSMatrixMultiplication *projectQKV,*queryKey,*applyAttention,*attentionOut,*up,*down;

    Stack(id<MTLDevice> device,Bytes mapped) : gpu(device) {
        @autoreleasepool {
            if(mapped.size()<576*MiB || mapped.size()%16384) throw std::runtime_error("Invalid PE weights");
            weights=[gpu newBufferWithBytesNoCopy:const_cast<uint8_t*>(mapped.data()) length:mapped.size()
                       options:MTLResourceStorageModeShared deallocator:nil];
            queue=[gpu newCommandQueue];
            if(!queue || !weights) throw std::runtime_error("Cannot share model pages with Metal");
            auto allocate=[&](size_t size) {
                auto b=[gpu newBufferWithLength:size options:MTLResourceStorageModeShared];
                if(!b) throw std::bad_alloc();
                return b;
            };
            Resource data("constants"), source("shaders");
            if(data.bytes.size()!=2*(2*577*64+24*13*1024)) throw std::runtime_error("Invalid PE constants");
            constants=allocate(data.bytes.size());
            memcpy(constants.contents,data.bytes.data(),data.bytes.size());
            x=allocate(bytes); y=allocate(bytes); z=allocate(bytes); qkv=allocate(3*bytes);
            splits=allocate(3*bytes); scores=allocate(16*n*584*2); hidden=allocate(4*bytes);
            NSString* code=[[NSString alloc] initWithBytes:source.bytes.data() length:source.bytes.size()
                                                  encoding:NSUTF8StringEncoding];
            NSError* error=nil;
            auto lib=[gpu newLibraryWithSource:code options:nil error:&error];
            if(!lib) throw std::runtime_error("Cannot compile GPU operations: "+utf8(error.localizedDescription));
            auto pipeline=[&](NSString* name) {
                auto fn=[lib newFunctionWithName:name];
                auto op=[gpu newComputePipelineStateWithFunction:fn error:nil];
                if(!op || op.threadExecutionWidth!=32 || op.maxTotalThreadsPerThreadgroup<256)
                    throw std::runtime_error("Unsupported Metal pipeline");
                return op;
            };
            norm=pipeline(@"normalizeRows"); split=pipeline(@"heads"); softmax=pipeline(@"softmaxRows");
            join=pipeline(@"joinHeads"); add=pipeline(@"residual"); activate=pipeline(@"gelu");
            auto op=[&](size_t k,size_t cols,bool transpose=false,int batch=1) {
                auto mm=[[MPSMatrixMultiplication alloc] initWithDevice:gpu transposeLeft:NO
                    transposeRight:transpose resultRows:n resultColumns:cols interiorColumns:k alpha:1 beta:0];
                if(!mm) throw std::runtime_error("Cannot initialize Metal matrix multiplication");
                mm.batchSize=batch;
                return mm;
            };
            projectQKV=op(1024,3072); queryKey=op(64,n,true,16); applyAttention=op(n,64,false,16);
            attentionOut=op(1024,1024); up=op(1024,4096); down=op(4096,1024);
        }
    }

    static MPSMatrix* matrix(Buffer buffer,size_t rows,size_t cols,size_t offset=0,size_t batch=1) {
        size_t stride=((cols+7)/8)*16;
        auto desc=[MPSMatrixDescriptor matrixDescriptorWithRows:rows columns:cols matrices:batch
                     rowBytes:stride matrixBytes:stride*rows dataType:MPSDataTypeFloat16];
        return [[MPSMatrix alloc] initWithBuffer:buffer offset:offset descriptor:desc];
    }

    void forward(const void* input,void* output) {
        @autoreleasepool {
            memcpy(x.contents,input,bytes);
            auto cmd=[queue commandBuffer];
            if(!cmd) throw std::runtime_error("Cannot create a command buffer");
            // Each offset selects the bias or normalization coefficients of this block.
            struct Slice {Buffer buffer; size_t offset=0;};
            auto dispatch=[&](Pipeline fn,size_t threads,std::initializer_list<Slice> args) {
                auto enc=[cmd computeCommandEncoder];
                [enc setComputePipelineState:fn];
                size_t j=0;
                for(auto& arg:args) [enc setBuffer:arg.buffer offset:arg.offset atIndex:j++];
                [enc dispatchThreads:MTLSizeMake(threads,1,1) threadsPerThreadgroup:MTLSizeMake(256,1,1)];
                [enc endEncoding];
            };
            auto a=matrix(y,n,1024), b=matrix(z,n,1024), packed=matrix(qkv,n,3072);
            auto q=matrix(splits,n,64,0,16), k=matrix(splits,n,64,bytes,16), v=matrix(splits,n,64,2*bytes,16);
            auto s=matrix(scores,n,n,0,16), result=matrix(z,n,64,0,16), h=matrix(hidden,n,4096);
            for(size_t i=0;i<24;++i) {
                size_t base=i*24*MiB;
                auto param=[&](size_t offset){return Slice{constants,4*n*64+(i*13+offset)*2048};};
                dispatch(norm,n*32,{{x},{y},param(0)});
                [projectQKV encodeToCommandBuffer:cmd leftMatrix:a
                    rightMatrix:matrix(weights,1024,3072,base) resultMatrix:packed];
                dispatch(split,count/2,{{qkv},{splits},param(2),{constants}});
                [queryKey encodeToCommandBuffer:cmd leftMatrix:q rightMatrix:k resultMatrix:s];
                dispatch(softmax,n*16*32,{{scores}});
                [applyAttention encodeToCommandBuffer:cmd leftMatrix:s rightMatrix:v resultMatrix:result];
                dispatch(join,count,{{z},{y}});
                [attentionOut encodeToCommandBuffer:cmd leftMatrix:a
                    rightMatrix:matrix(weights,1024,1024,base+6*MiB) resultMatrix:b];
                dispatch(add,count,{{x},{z},param(5)});
                dispatch(norm,n*32,{{x},{y},param(6)});
                [up encodeToCommandBuffer:cmd leftMatrix:a
                    rightMatrix:matrix(weights,1024,4096,base+8*MiB) resultMatrix:h];
                dispatch(activate,count*4,{{hidden},param(8)});
                [down encodeToCommandBuffer:cmd leftMatrix:h
                    rightMatrix:matrix(weights,4096,1024,base+16*MiB) resultMatrix:b];
                dispatch(add,count,{{x},{z},param(12)});
            }
            [cmd commit];
            [cmd waitUntilCompleted];
            if(cmd.status!=MTLCommandBufferStatusCompleted) throw std::runtime_error("Metal execution failed");
            memcpy(output,x.contents,bytes);
        }
    }
};

struct Run {
    Stack& stack;
    OrtStatusPtr ComputeV2(OrtKernelContext* ctx) noexcept {
        try {
            Ort::KernelContext c(ctx);
            auto in=c.GetInput(0);
            auto dims=in.GetTensorTypeAndShapeInfo().GetShape();
            if(dims!=vector<int64_t>{1,577,1024}) throw std::runtime_error("Unexpected patch count");
            auto out=c.GetOutput(0,dims);
            stack.forward(in.GetTensorRawData(),out.GetTensorMutableRawData());
            return nullptr;
        } catch (const std::exception& e) {return Ort::Status(e).release();}
    }
};

struct Blocks : Ort::CustomOpBase<Blocks,Run,true> {
    Stack& stack;
    explicit Blocks(Stack& s):stack(s){}
    const char* GetName() const{return "VisionBlocks";}
    size_t GetInputTypeCount() const{return 1;}
    size_t GetOutputTypeCount() const{return 1;}
    ONNXTensorElementDataType GetInputType(size_t) const{return ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT16;}
    ONNXTensorElementDataType GetOutputType(size_t) const{return ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT16;}
    OrtStatusPtr CreateKernelV2(const OrtApi&,const OrtKernelInfo*,void** out) const noexcept {
        try { *out=new Run{stack};return nullptr; }
        catch(const std::exception& e) {return Ort::Status(e).release();}
    }
};

struct Acceleration : Vision {
    Stack stack;
    Blocks op;
    Acceleration(id<MTLDevice> device,Bytes weights):stack(device,weights),op(stack){}
    void registerOp(Ort::CustomOpDomain& domain) override {domain.Add(&op);}
};
}
std::unique_ptr<Vision> Vision::create(Bytes weights) {
    auto dev=MTLCreateSystemDefaultDevice();
    if(!dev || !MPSSupportsMTLDevice(dev) || dev.maxBufferLength<weights.size()) return {};
    return std::make_unique<Acceleration>(dev,weights);
}
}
