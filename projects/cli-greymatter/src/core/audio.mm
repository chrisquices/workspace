#include "audio.hpp"
#import <Metal/Metal.h>
#include <Accelerate/Accelerate.h>
#include <whisper.h>
#include <array>
#include <cmath>
#include <limits>

namespace gm {
namespace {
bool audible(std::span<const float> samples) {
    float top=0;
    if(!samples.empty()) vDSP_maxmgv(samples.data(),1,&top,samples.size());
    return std::isfinite(top) && top>1e-5f;
}

// CLAP HTSAT unfused. Centered Hann windows, power spectrum and Slaney
// area-normalized filters, matching the pinned 48 kHz feature extractor.
struct Mel {
    static constexpr int n=1024, bins=513, bands=64, frames=1001;
    vDSP_DFT_Setup fft=nullptr;
    std::array<float,n> hann;
    std::array<vector<std::pair<int,float>>,bands> filters;
    Mel() {
        fft=vDSP_DFT_zop_CreateSetup(nullptr,n,vDSP_DFT_FORWARD);
        if(!fft) throw std::runtime_error("Cannot set up audio analysis");
        for(int i=0;i<n;++i) hann[i]=float(.5-.5*std::cos(2*M_PI*i/n));
        auto hz=[](double mel){return mel<15?200*mel/3:1000*std::exp((mel-15)*std::log(6.4)/27);};
        double begin=50*3./200, end=15+27*std::log(14.)/std::log(6.4);
        auto point=[&](int i){return hz(begin+i*(end-begin)/(bands+1));};
        for(int b=0;b<bands;++b) {
            auto l=point(b),c=point(b+1),r=point(b+2);
            for(int k=0;k<bins;++k) {
                double f=48000.*k/n, w=std::min((f-l)/(c-l),(r-f)/(r-c));
                if(w>0) filters[b].push_back({k,float(2*w/(r-l))});
            }
        }
    }
    ~Mel(){vDSP_DFT_DestroySetup(fft);}
    Floats features(std::span<const float> samples) const {
        if(samples.empty() || samples.size()>480000) throw std::runtime_error("Invalid sound window");
        Floats signal(480000,0);
        for(size_t i=0;i+samples.size()<=signal.size();i+=samples.size())
            std::copy(samples.begin(),samples.end(),signal.begin()+i);
        Floats mel(frames*bands);
        float re[n],zero[n]{},outR[n],outI[n],power[bins];
        for(int i=0;i<frames;++i) {
            int base=i*480-n/2;
            for(int t=0;t<n;++t) {
                int k=std::abs(base+t);
                if(k>=int(signal.size())) k=2*int(signal.size())-2-k;
                re[t]=signal[k]*hann[t];
            }
            vDSP_DFT_Execute(fft,re,zero,outR,outI);
            for(int k=0;k<bins;++k) power[k]=outR[k]*outR[k]+outI[k]*outI[k];
            for(int b=0;b<bands;++b) {
                double total=0;
                for(auto [k,f]:filters[b]) total+=power[k]*f;
                mel[i*bands+b]=float(10*std::log10(std::max(1e-10,total)));
            }
        }
        return mel;
    }
};

// Deliver bounded windows on the source timeline, including a short final
// window. Stop at discontinuities instead of indexing fabricated silence.
template<class Consume>
void windows(const string& path,int track,int rate,size_t width,bool sliding,Consume consume) {
    Floats buffer;
    double start=0;
    size_t overlap=0;
    auto advance=[&](size_t n) {
        buffer.erase(buffer.begin(),buffer.begin()+n);
        start+=double(n)/rate;
    };
    auto finish=[&] {
        if(buffer.size()>overlap) consume(std::span<const float>(buffer),start,true);
        buffer.clear();
        overlap=0;
    };
    pcm(path,track,rate,[&](std::span<const float> block,double t) {
        if(!buffer.empty() && std::abs(t-(start+double(buffer.size())/rate))>.05) finish();
        if(buffer.empty()) start=t;
        buffer.insert(buffer.end(),block.begin(),block.end());
        while(buffer.size()>=width) {
            size_t step=consume(std::span<const float>(buffer.data(),width),start,false);
            if(!step || step>width) throw std::runtime_error("Invalid audio window");
            overlap=sliding?width-step:0;
            advance(step);
        }
    });
    finish();
}

using SpeechHandle=std::unique_ptr<whisper_context,decltype(&whisper_free)>;
SpeechHandle speechModel() {
    whisper_log_set([](ggml_log_level,const char*,void*){},nullptr);
    Resource weights("whisper");
    auto params=whisper_context_default_params();
    // The bundled Metal backend can be registered even on a headless worker.
    params.use_gpu=MTLCreateSystemDefaultDevice()!=nil;
    params.flash_attn=true;
    auto load=[&]{
        return whisper_init_from_buffer_with_params(const_cast<uint8_t*>(weights.bytes.data()),
                                                    weights.bytes.size(),params);
    };
    SpeechHandle model(load(),whisper_free);
    if(!model && params.use_gpu) {
        params.use_gpu=false;
        model.reset(load());
    }
    if(!model) throw std::runtime_error("Cannot initialize Whisper");
    return model;
}

// Find a low-energy boundary in the last five seconds of a speech window.
size_t pause(std::span<const float> audio) {
    size_t best=audio.size();
    float lowest=std::numeric_limits<float>::max();
    for(size_t i=audio.size()-800;i>=audio.size()-80000;i-=800) {
        float energy=0;
        vDSP_svesq(audio.data()+i-800,1,&energy,1600);
        if(energy<lowest) {lowest=energy;best=i;}
        if(energy<1e-8f) break;
    }
    return best;
}
}

void sounds(Job& job,int track) {
    Mel mel;
    const size_t hop[]={480000,384000,240000,120000};
    windows(job.path,track,48000,480000,true,[&](std::span<const float> block,double t,bool) {
        if(audible(block)) {
            auto features=mel.features(block);
            auto start=std::max(0LL,llround(t*1000));
            auto end=start+std::max(1LL,llround(block.size()/48.));
            job.record(Space::Sound,{{"source","sound"},{"track",track},{"start_ms",start},{"end_ms",end}},
                       job.network.sound(features));
        }
        return hop[job.options.accuracy];
    });
}

void transcribe(Job& job,int track) {
    std::shared_ptr<whisper_context> local;
    auto& model = job.network.warm ? job.network.speech : local;
    auto params=whisper_full_default_params(WHISPER_SAMPLING_GREEDY);
    params.n_threads=4;
    params.print_special=params.print_progress=params.print_realtime=params.print_timestamps=false;
    params.no_context=true;
    params.translate=false;
    params.language="en";
    params.temperature_inc=0;
    params.greedy.best_of=1;
    params.suppress_nst=true;
    windows(job.path,track,16000,28*16000,false,[&](std::span<const float> block,double t,bool tail) {
        size_t n=tail ? block.size() : pause(block);
        auto audio=block.first(n);
        if(!audible(audio)) return n;
        if(!model) model=speechModel();
        Floats padded;
        if(audio.size()<16000) {
            padded.assign(audio.begin(),audio.end());
            padded.resize(16000,0);
            audio=padded;
        }
        if(whisper_full(model.get(),params,audio.data(),int(audio.size()))) {
            model.reset();
            throw std::runtime_error("Speech transcription failed");
        }
        auto base=std::max(0LL,llround(t*1000));
        auto length=std::max(1LL,llround(n/16.));
        for(int i=0; i<whisper_full_n_segments(model.get()); ++i) {
            string words=whisper_full_get_segment_text(model.get(),i);
            if(words.find_first_not_of(" \t\r\n")==string::npos ||
               whisper_full_get_segment_no_speech_prob(model.get(),i)>.85f) continue;
            auto first=std::clamp(10LL*whisper_full_get_segment_t0(model.get(),i),0LL,length-1);
            auto last=std::clamp(10LL*whisper_full_get_segment_t1(model.get(),i),first+1,length);
            job.defer(std::move(words),{{"source","speech"},{"track",track},{"start_ms",base+first},
                                       {"end_ms",base+last},{"transcriber","Whisper-small.en-q8_0"}});
        }
        if(job.needsFlush()) {
            if (!job.network.warm) model.reset();
            @autoreleasepool { job.flush(); }
            if (!job.network.warm) job.network.release();
        }
        return n;
    });
}
}
