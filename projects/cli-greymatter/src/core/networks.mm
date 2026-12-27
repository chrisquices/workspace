#include "vision.hpp"
#include <onnxruntime_cxx_api.h>
#include <Accelerate/Accelerate.h>

namespace gm {
namespace {
// The graph and the matrix data have independent mappings. ORT sees ordinary
// activations, while Accelerate reads the large constant weights in place.
struct Kernel {
    const uint8_t* data;
    size_t rows, cols, width;
    bool lookup;
    Kernel(Ort::ConstKernelInfo info, Bytes bytes, size_t width, bool lookup)
        : rows(info.GetAttribute<int64_t>("rows")), cols(info.GetAttribute<int64_t>("columns")),
          width(width), lookup(lookup) {
        size_t off = info.GetAttribute<int64_t>("offset");
        if (!rows || !cols || off%16384 || off > bytes.size() ||
            (bytes.size()-off)/width/rows < cols) throw std::runtime_error("Invalid matrix extent");
        data = bytes.data()+off;
    }

    void linear(const void* input, void* output, size_t m) {
        auto descriptor = [this](const void* p, size_t i, size_t j) {
            BNNSNDArrayDescriptor a{};
            a.layout = BNNSDataLayout2DFirstMajor;
            a.size[0] = i;
            a.size[1] = j;
            a.data_type = width == 2 ? BNNSDataTypeFloat16 : BNNSDataTypeFloat32;
            a.data = const_cast<void*>(p);
            return a;
        };
        auto a = descriptor(input,m,rows), b = descriptor(data,rows,cols), c = descriptor(output,m,cols);
        if (BNNSMatMul(false,false,1,&a,&b,&c,nullptr,nullptr))
            throw std::runtime_error("Accelerate matrix operation failed");
    }

    OrtStatusPtr ComputeV2(OrtKernelContext* ctx) noexcept {
        try {
            Ort::KernelContext context(ctx);
            auto x = context.GetInput(0);
            auto info = x.GetTensorTypeAndShapeInfo();
            auto shape = info.GetShape();
            if (lookup) {
                shape.push_back(cols);
                auto y = context.GetOutput(0,shape);
                auto* out = static_cast<uint8_t*>(y.GetTensorMutableRawData());
                auto* ids = x.GetTensorData<int64_t>();
                for (size_t i=0; i<info.GetElementCount(); ++i) {
                    if (uint64_t(ids[i]) >= rows) throw std::runtime_error("Invalid vocabulary index");
                    memcpy(out+i*cols*width,data+ids[i]*cols*width,cols*width);
                }
            } else {
                if (shape.size()<2 || shape.back()!=int64_t(rows))
                    throw std::runtime_error("Matrix input shape mismatch");
                shape.back() = cols;
                auto y=context.GetOutput(0,shape);
                linear(x.GetTensorRawData(), y.GetTensorMutableRawData(), info.GetElementCount()/rows);
            }
            return nullptr;
        } catch (const std::exception& e) { return Ort::Status(e).release(); }
    }
};

struct Op : Ort::CustomOpBase<Op, Kernel, true> {
    Bytes bytes;
    const char* name;
    bool lookup, half;
    Op(Bytes data, const char* n, bool token, bool fp16):bytes(data),name(n),lookup(token),half(fp16){}
    const char* GetName() const { return name; }
    size_t GetInputTypeCount() const { return 1; }
    size_t GetOutputTypeCount() const { return 1; }
    ONNXTensorElementDataType GetInputType(size_t) const {
        return lookup ? ONNX_TENSOR_ELEMENT_DATA_TYPE_INT64 : GetOutputType(0);
    }
    ONNXTensorElementDataType GetOutputType(size_t) const {
        return half ? ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT16 : ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT;
    }
    OrtStatusPtr CreateKernelV2(const OrtApi&, const OrtKernelInfo* info, void** out) const noexcept {
        try {
            *out = new Kernel(Ort::ConstKernelInfo(info),bytes,half?2:4,lookup);
            return nullptr;
        } catch (const std::exception& e) { return Ort::Status(e).release(); }
    }
};

Ort::Env& runtime() {
    static Ort::Env env(ORT_LOGGING_LEVEL_ERROR,"greymatter");
    return env;
}
constexpr const char* names[] = {"pequery","picture","language","soundquery","sound","yolox","vitpose","dwpose"};
}

struct Network::State {
    std::unique_ptr<Resource> weights;
    Bytes data;
    std::unique_ptr<Vision> vision;
    Resource graph;
    Op ops[4];
    Ort::CustomOpDomain domain{"greymatter"};
    Ort::Session session{nullptr};
    Ort::MemoryInfo cpu = Ort::MemoryInfo::CreateCpu(OrtArenaAllocator,OrtMemTypeDefault);
    explicit State(Encoder k,bool allowGPU)
        : weights(k==Encoder::Detector || k==Encoder::DWPose ? nullptr :
                  std::make_unique<Resource>(string(names[int(k)])+".data")),
          data(weights ? weights->bytes : Bytes{}),
          vision(k==Encoder::Picture && allowGPU?Vision::create(data):nullptr),
          graph(vision?"accelerated":names[int(k)]),
          ops{{data,"Tokens16",true,true},{data,"Tokens32",true,false},
              {data,"Matrix16",false,true},{data,"Matrix32",false,false}} {
        Ort::SessionOptions opts;
        for (auto& op:ops) domain.Add(&op);
        if(vision) vision->registerOp(domain);
        opts.Add(domain);
        opts.SetIntraOpNumThreads(4).SetInterOpNumThreads(1);
        opts.AddConfigEntry("session.intra_op.allow_spinning","0");
        opts.SetGraphOptimizationLevel(GraphOptimizationLevel::ORT_ENABLE_EXTENDED);
        session=Ort::Session(runtime(),graph.bytes.data(),graph.bytes.size(),opts);
    }

    template<class T> Ort::Value tensor(vector<T>& x, const vector<int64_t>& dims) {
        return Ort::Value::CreateTensor<T>(cpu,x.data(),x.size(),dims.data(),dims.size());
    }

    Floats run(const char** keys, Ort::Value* inputs, size_t count, const char* output, size_t size) {
        auto result=session.Run(Ort::RunOptions{nullptr},keys,inputs,count,&output,1);
        auto& v=result.at(0);
        if(v.GetTensorTypeAndShapeInfo().GetElementCount()!=size)
            throw std::runtime_error("Unexpected encoder output size");
        auto* ptr=v.GetTensorData<float>();
        return {ptr,ptr+size};
    }
};

Network::Network()=default;
Network::~Network()=default;
void Network::release() { states.clear(); }
Network::State& Network::load(Encoder kind) {
    if (auto found = states.find(kind); found != states.end()) return *found->second;
    if (!warm && kind!=Encoder::VitPose && kind!=Encoder::DWPose) release();
    @autoreleasepool {
        return *states.emplace(kind, std::make_unique<State>(kind,allowGPU)).first->second;
    }
}

Floats Network::words(Space space, Tokens ids) {
    if (ids.empty()) throw Invalid("Empty query");
    if (space==Space::Visual) {
        if(ids.size()>32) throw Invalid("Visual queries allow 30 content tokens. For longer phrases set --visual false and enable --text or --sound.");
        ids.resize(32,0);
    }
    if(ids.size()>512) throw Invalid("Text exceeds the encoder context");
    auto& net = load(space==Space::Visual ? Encoder::VisualQuery :
                     space==Space::Sound ? Encoder::SoundQuery : Encoder::Language);
    const char* names[]={"input_ids","attention_mask","token_type_ids"};
    vector<int64_t> shape{1,int64_t(ids.size())};
    auto in=net.tensor(ids,shape);
    if(space!=Space::Text)
        return net.run(names,&in,1,"text_embeds",space==Space::Visual?1024:512);
    Tokens mask(ids.size(),1), types(ids.size(),0);
    Ort::Value inputs[]={std::move(in),net.tensor(mask,shape),net.tensor(types,shape)};
    auto all=net.run(names,inputs,3,"last_hidden_state",ids.size()*768);
    Floats avg(768);
    for (size_t i=0; i<all.size(); ++i) avg[i%768]+=all[i]/float(ids.size());
    return avg;
}

Floats Network::picture(Floats& pixels) {
    try {
        auto& net=load(Encoder::Picture);
        auto x=net.tensor(pixels,{1,3,336,336});
        const char* key="pixel_values";
        return net.run(&key,&x,1,"image_embeds",1024);
    } catch(const std::exception& e) {
        auto found = states.find(Encoder::Picture);
        if(!allowGPU || (found != states.end() && !found->second->vision)) throw;
        std::fprintf(stderr,"greymatter: switching to CPU after %s\n",e.what());
        states.erase(Encoder::Picture);
        allowGPU=false;
        return picture(pixels);
    }
}

Floats Network::sound(Floats& features) {
    auto& net=load(Encoder::Audio);
    auto x=net.tensor(features,{1,1,1001,64});
    const char* key="input_features";
    return net.run(&key,&x,1,"audio_embeds",512);
}
Floats Network::detect(Floats& pixels) {
    auto& net=load(Encoder::Detector);
    auto x=net.tensor(pixels,{1,3,640,640});
    const char* key="input";
    const char* output="dets";
    auto out=net.session.Run(Ort::RunOptions{nullptr},&key,&x,1,&output,1);
    auto shape=out[0].GetTensorTypeAndShapeInfo().GetShape();
    if(shape.size()!=3 || shape[0]!=1 || shape[1]<0 || shape[2]!=5)
        throw std::runtime_error("Unexpected person detection shape.");
    if(!shape[1]) return {};
    auto boxes=out[0].GetTensorData<float>();
    return {boxes,boxes+shape[1]*5};
}

Floats Network::poseHeat(Floats& pixels) {
    auto& net=load(Encoder::VitPose);
    auto x=net.tensor(pixels,{2,3,256,192});
    const char* key="input";
    return net.run(&key,&x,1,"heat",2*17*64*48);
}

std::pair<Floats,Floats> Network::poseRefinement(Floats& pixels) {
    auto& net=load(Encoder::DWPose);
    auto x=net.tensor(pixels,{1,3,384,288});
    const char* key="input";
    const char* outputs[]={"simcc_x","simcc_y"};
    auto out=net.session.Run(Ort::RunOptions{nullptr},&key,&x,1,outputs,2);
    auto body=[&](int index,int bins) {
        auto dims=out[index].GetTensorTypeAndShapeInfo().GetShape();
        if(dims.size()!=3 || dims[0]!=1 || dims[1]<17 || dims[2]!=bins)
            throw std::runtime_error("Unexpected DWPose shape.");
        auto values=out[index].GetTensorData<float>();
        return Floats(values,values+17*bins);
    };
    return {body(0,576),body(1,768)};
}
}
