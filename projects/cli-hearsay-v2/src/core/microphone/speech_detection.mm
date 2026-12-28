#include "shared.hpp"
#include <Accelerate/Accelerate.h>
#include <mlx/mlx.h>
#include <cmath>
#include <cstring>

namespace hearsay {
namespace mx = mlx::core;

// MLX Audio Silero v6, 16 kHz branch. Each step consumes 512 new samples
// and the preceding 64, then produces one probability and one recurrent state.
class Detector::Silero {
    std::map<string,mx::array> weights;
    std::array<float,64> context{};
    mx::array hidden = mx::zeros({1,128});
    mx::array cell = mx::zeros({1,128});

    const mx::array& weight(const string& key) const { return weights.at("vad_16k." + key); }
public:
    explicit Silero(Bytes data) {
        uint64_t length;
        if (data.size()<sizeof(length)) throw std::runtime_error("Missing Silero header");
        std::memcpy(&length,data.data(),sizeof(length));
        data=data.subspan(sizeof(length));
        if (length>data.size()) throw std::runtime_error("Truncated Silero header");
        auto header=reinterpret_cast<const char*>(data.data());
        auto manifest=Json::parse(header,header+length);
        data=data.subspan(length);
        for (const auto& [name,tensor]:manifest.items()) {
            if (name=="__metadata__") continue;
            auto offsets=tensor.at("data_offsets").get<std::array<size_t,2>>();
            auto shape=tensor.at("shape").get<vector<int>>();
            size_t bytes=sizeof(float);
            for (int n:shape) {
                if (n<=0 || bytes>data.size()/n) throw std::runtime_error("Invalid Silero shape");
                bytes*=n;
            }
            if (tensor.at("dtype")!="F32" || offsets[1]>data.size() || offsets[0]>offsets[1] ||
                offsets[1]-offsets[0]!=bytes) throw std::runtime_error("Invalid Silero weights");
            weights.try_emplace(name,reinterpret_cast<const float*>(data.data()+offsets[0]),
                                mx::Shape(shape.begin(),shape.end()),mx::float32);
        }
        score(Frame{});
        reset();
    }
    void reset() {
        context.fill(0);
        hidden=mx::zeros({1,128});
        cell=mx::zeros({1,128});
    }
    float score(const Frame& frame) {
        std::array<float,640> window;
        std::copy(context.begin(),context.end(),window.begin());
        std::copy(frame.begin(),frame.end(),window.begin()+64);
        std::copy_n(frame.rbegin()+1,64,window.begin()+576);
        std::copy_n(frame.end()-64,64,context.begin());
        auto input=mx::array(window.data(),{1,640,1},mx::float32);
        auto parts=mx::split(mx::conv1d(input,weight("stft_conv.weight"),128),2,2);
        auto x=mx::sqrt(mx::square(parts[0])+mx::square(parts[1]));
        for (int i=1;i<=4;++i) {
            auto key="conv"+std::to_string(i);
            int stride=i==2 || i==3 ? 2 : 1;
            x=mx::maximum(mx::conv1d(x,weight(key+".weight"),stride,1)+weight(key+".bias"),mx::array(0.f));
        }
        auto gates=mx::matmul(mx::reshape(x,{1,128}),mx::transpose(weight("lstm.Wx")))
                  +mx::matmul(hidden,mx::transpose(weight("lstm.Wh")))+weight("lstm.bias");
        auto g=mx::split(gates,4,1);
        cell=mx::sigmoid(g[1])*cell+mx::sigmoid(g[0])*mx::tanh(g[2]);
        hidden=mx::sigmoid(g[3])*mx::tanh(cell);
        auto logits=mx::conv1d(mx::reshape(mx::maximum(hidden,mx::array(0.f)),{1,1,128}),
                               weight("final_conv.weight"))+weight("final_conv.bias");
        auto probability=mx::sigmoid(logits);
        mx::eval(probability,hidden,cell);
        return probability.item<float>();
    }
};

Detector::Detector(Bytes model) : vad(std::make_unique<Silero>(model)) {}
Detector::~Detector()=default;
void Detector::reset() {
    vad->reset();
    history.clear();
    audio.clear();
    quiet=voiced=0;
    active=false;
    noise=.0005f;
}

Detector::Action Detector::process(const Frame& frame,int silenceMs) {
    float p=vad->score(frame);
    if (active) {
        audio.insert(audio.end(),frame.begin(),frame.end());
        quiet=p>=.36f ? 0 : quiet+int64_t(frame.size());
        if (quiet<int64_t(silenceMs)*16) return Action::none;
        active=false;
        quiet=0;
        vad->reset();
        return Action::ended;
    }
    constexpr int onset=4;
    history.push_back(frame);
    if (history.size()>8+onset) history.pop_front();
    float level=frameLevel(frame);
    if (p<.2f) noise+=.04f*(std::min(level,.004f)-noise);
    voiced=level>=std::max(.001f,noise*2.5f) && p>=.62f ? voiced+1 : 0;
    if (voiced<onset) return Action::none;
    active=true;
    voiced=0;
    for (const auto& part:history) audio.insert(audio.end(),part.begin(),part.end());
    history.clear();
    return Action::started;
}

float Detector::frameLevel(const Frame& frame) {
    float mean, square;
    vDSP_meanv(frame.data(), 1, &mean, frame.size());
    vDSP_measqv(frame.data(), 1, &square, frame.size());
    return std::sqrt(std::max(0.f, square - mean * mean));
}

}  // namespace hearsay
