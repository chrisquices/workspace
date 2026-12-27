#include "apple.hpp"
#include "audio.hpp"
#include <filesystem>
#include <cmath>
extern "C" {
#include <libavformat/avformat.h>
#include <libavcodec/avcodec.h>
#include <libavutil/display.h>
#include <libswresample/swresample.h>
#include <libswscale/swscale.h>
}

namespace gm {
namespace {
void check(int result,const char* stage) {
    if(result>=0) return;
    char reason[AV_ERROR_MAX_STRING_SIZE]{};
    av_strerror(result,reason,sizeof(reason));
    throw std::runtime_error(string(stage)+": "+reason);
}

struct Input {
    AVFormatContext* file=nullptr;
    AVIOContext* io=nullptr;
    explicit Input(const string& path) {
        av_log_set_level(AV_LOG_QUIET);
        auto local=std::filesystem::absolute(path).string();
        try {
            check(avio_open(&io,("file:"+local).c_str(),AVIO_FLAG_READ),"Open media");
            file=avformat_alloc_context();
            if(!file) throw std::bad_alloc();
            file->pb=io;
            file->flags|=AVFMT_FLAG_CUSTOM_IO;
            file->max_streams=128;
            file->max_index_size=16<<20;
            // Input may contain playlists, external references or other paths.
            file->io_open=[](AVFormatContext*,AVIOContext**,const char*,int,AVDictionary**){return AVERROR(EPERM);};
            check(avformat_open_input(&file,local.c_str(),nullptr,nullptr),"Unsupported or damaged file");
            check(avformat_find_stream_info(file,nullptr),"Read tracks");
        } catch(...) {close(); throw;}
    }
    void close() {
        if(file) avformat_close_input(&file);
        if(io) avio_closep(&io);
    }
    ~Input(){close();}
    int best(AVMediaType kind) const {
        int n=av_find_best_stream(file,kind,-1,-1,nullptr,0);
        if(n>=0 && !(file->streams[n]->disposition & AV_DISPOSITION_ATTACHED_PIC)) return n;
        for(unsigned i=0;i<file->nb_streams;++i)
            if(file->streams[i]->codecpar->codec_type==kind &&
               !(file->streams[i]->disposition & AV_DISPOSITION_ATTACHED_PIC)) return int(i);
        return -1;
    }
    double origin() const {return file->start_time==AV_NOPTS_VALUE ? 0 : double(file->start_time)/AV_TIME_BASE;}
};

struct Decoder {
    Input& input;
    AVStream* stream;
    AVCodecContext* ctx=nullptr;
    AVPacket* packet=nullptr;
    AVFrame* frame=nullptr;
    bool flushed=false;
    double unit, offset;
    Decoder(Input& file,int track):input(file) {
        if(track<0 || unsigned(track)>=file.file->nb_streams) throw std::runtime_error("Missing track");
        stream=file.file->streams[track];
        unit=av_q2d(stream->time_base);
        if(!std::isfinite(unit) || unit<=0) throw std::runtime_error("Invalid time base");
        offset=stream->start_time==AV_NOPTS_VALUE ? input.origin() : stream->start_time*unit;
        auto* codec=avcodec_find_decoder(stream->codecpar->codec_id);
        if(!codec) throw std::runtime_error("Missing decoder");
        try {
            packet=av_packet_alloc();
            frame=av_frame_alloc();
            ctx=avcodec_alloc_context3(codec);
            if(!packet || !ctx || !frame) throw std::bad_alloc();
            check(avcodec_parameters_to_context(ctx,stream->codecpar),"Read codec parameters");
            ctx->thread_count=3;
            ctx->max_pixels=48000000;
            ctx->max_samples=1<<24;
            ctx->pkt_timebase=stream->time_base;
            check(avcodec_open2(ctx,codec,nullptr),"Open decoder");
        } catch(...) {close();throw;}
    }
    void close(){av_packet_free(&packet); av_frame_free(&frame); avcodec_free_context(&ctx);}
    ~Decoder(){close();}
    bool next() {
        while(true) {
            int rc=avcodec_receive_frame(ctx,frame);
            if(rc>=0) return true;
            if(rc==AVERROR_EOF) return false;
            if(rc!=AVERROR(EAGAIN)) check(rc,"Decode frame");
            if(flushed) return false;
            do {
                av_packet_unref(packet);
                rc=av_read_frame(input.file,packet);
                if(rc==AVERROR_EOF) {flushed=true;break;}
                check(rc,"Read media packet");
            } while(packet->stream_index!=stream->index);
            rc=avcodec_send_packet(ctx,flushed?nullptr:packet);
            av_packet_unref(packet);
            if(rc!=AVERROR_EOF) check(rc,"Submit media packet");
        }
    }
    double timestamp(double fallback) const {
        auto pts=frame->best_effort_timestamp;
        return pts==AV_NOPTS_VALUE ? fallback : pts*unit-input.origin();
    }
    bool seek(double seconds) {
        auto target=llround((seconds+input.origin())/unit);
        if(av_seek_frame(input.file,stream->index,target,AVSEEK_FLAG_BACKWARD)<0) return false;
        avcodec_flush_buffers(ctx);
        flushed=false;
        return true;
    }
};

Image convert(AVFrame* f,AVStream* stream,int maxSide) {
    if(f->width<=0 || f->height<=0 || int64_t(f->width)*f->height>48000000)
        throw std::runtime_error("Invalid frame dimensions");
    auto* matrix=av_packet_side_data_get(stream->codecpar->coded_side_data,stream->codecpar->nb_coded_side_data,
                                         AV_PKT_DATA_DISPLAYMATRIX);
    double degrees=matrix && matrix->size>=9*sizeof(int32_t)
        ? av_display_rotation_get(reinterpret_cast<const int32_t*>(matrix->data)):0;
    int turns=std::isfinite(degrees)?(int(std::lround(-degrees/90))%4+4)%4:0;
    double scale=std::min(1.,double(maxSide)/std::max(f->width,f->height));
    int w=std::max(1,int(std::round(f->width*scale))), h=std::max(1,int(std::round(f->height*scale)));
    SwsContext* sws=sws_getContext(f->width,f->height,AVPixelFormat(f->format),w,h,AV_PIX_FMT_RGB24,
                                    SWS_BILINEAR,nullptr,nullptr,nullptr);
    if(!sws) throw std::runtime_error("Unsupported video pixel format");
    int stride=(w*3+63)&~63;
    vector<uint8_t> rgb(size_t(stride)*h+64);
    uint8_t* dst[]={rgb.data(),nullptr,nullptr,nullptr};
    int strides[]={stride,0,0,0};
    int result=sws_scale(sws,f->data,f->linesize,0,f->height,dst,strides);
    sws_free_context(&sws);
    check(result,"Convert frame");
    if(!turns) return rgbImage(rgb.data(),w,h,stride);
    int width=turns%2?h:w,height=turns%2?w:h;
    vector<uint8_t> rotated(size_t(width)*height*3);
    for(int y=0;y<h;++y) for(int x=0;x<w;++x) {
        int col=turns==1?h-1-y:turns==2?w-1-x:y;
        int row=turns==1?x:turns==2?h-1-y:w-1-x;
        memcpy(rotated.data()+(row*width+col)*3,rgb.data()+y*stride+x*3,3);
    }
    return rgbImage(rotated.data(),width,height,width*3);
}

double duration(Decoder& d) {
    if(d.stream->duration>0) return d.stream->duration*d.unit;
    if(d.input.file->duration>0) return double(d.input.file->duration)/AV_TIME_BASE;
    // Containers without a duration can still expose packet timestamps.
    double end=0;
    while(av_read_frame(d.input.file,d.packet)>=0) {
        if(d.packet->stream_index==d.stream->index && d.packet->pts!=AV_NOPTS_VALUE)
            end=std::max(end,d.packet->pts*d.unit+d.packet->duration*d.unit-d.offset);
        av_packet_unref(d.packet);
    }
    if(!d.seek(d.offset-d.input.origin())) throw std::runtime_error("Cannot rewind an untimed video");
    return end;
}

void video(Job& job,Input& input,int track) {
    Decoder d(input,track);
    double seconds=duration(d);
    if(!std::isfinite(seconds) || seconds<0 || seconds>31536000) throw std::runtime_error("Invalid video duration");
    auto rate=av_guess_frame_rate(input.file,d.stream,nullptr);
    double step=rate.num>0 && rate.den>0 ? av_q2d(av_inv_q(rate)):1./30.;
    size_t count=sampleBudget(seconds,job.options.accuracy);
    if(d.stream->nb_frames>0) count=std::min(count,size_t(d.stream->nb_frames));
    double start=d.offset-input.origin(), window=seconds/count;
    double stamp=start-step, last=-1e20;
    bool available=false;
    int missing=0;
    for(size_t i=0; i<count; ++i) @autoreleasepool {
        double target=start+(i+.5)*window;
        // Prefer a real edit/keyframe close to the center of its time bucket.
        if(window>.25) {
            auto* entry=avformat_index_get_entry_from_timestamp(d.stream,llround((target+input.origin())/d.unit),
                                                                 AVSEEK_FLAG_BACKWARD);
            if(entry && (entry->flags&AVINDEX_KEYFRAME)) {
                double cut=entry->timestamp*d.unit-input.origin();
                if(cut>=target-.4*window && cut<=target) target=cut;
            }
        }
        if(target-stamp>2. && d.seek(target)) {
            available=false;
            stamp=target-step;
        }
        while(!available || stamp+(d.frame->duration>0?d.frame->duration*d.unit:step)<=target+1e-8) {
            if(!d.next()) {available=false;break;}
            available=true;
            stamp=d.timestamp(stamp+step);
        }
        if(!available) {missing+=int(count-i); break;}
        if(stamp<=last+1e-7) continue;
        if(stamp>target+window && i+1<count) {++missing;continue;}
        last=stamp;
        auto img=convert(d.frame,d.stream,job.options.ocr?1920:672);
        double length=d.frame->duration>0?d.frame->duration*d.unit:step;
        auto ms=std::max(0LL,llround(stamp*1000));
        Json source={{"source","frame"},{"track",track},{"start_ms",ms},
                     {"end_ms",ms+std::max(1LL,llround(length*1000))}};
        job.picture(img.value,std::move(source),true);
    }
    if(missing) job.warn("video",std::to_string(missing)+" sampling windows could not be decoded");
}

struct Resampler {
    SwrContext* swr=nullptr;
    ~Resampler(){swr_free(&swr);}
};
}

void pcm(const string& path,int track,int rate,const Block& consume) {
    Input input(path);
    Decoder d(input,track);
    Resampler res;
    AVChannelLayout mono=AV_CHANNEL_LAYOUT_MONO;
    int originalRate=0,channels=0,format=-1;
    int64_t delivered=0;
    double start=0;
    Floats out;
    auto send=[&](const uint8_t** src,int n) {
        int size=swr_get_out_samples(res.swr,n);
        check(size,"Measure audio");
        if(size>rate*120) throw std::runtime_error("Audio packet exceeds two minutes");
        out.resize(size+64);
        uint8_t* buffers[]={reinterpret_cast<uint8_t*>(out.data())};
        int written=swr_convert(res.swr,buffers,int(out.size()),src,n);
        check(written,"Resample audio");
        if(written) consume({out.data(),size_t(written)}, start+double(delivered)/rate);
        delivered+=written;
        return written;
    };
    bool decoded=false;
    while(d.next()) {
        auto* f=d.frame;
        if(!f->nb_samples) continue;
        if(!res.swr) {
            start=d.timestamp(d.offset-input.origin());
            originalRate=f->sample_rate;
            channels=f->ch_layout.nb_channels;
            format=f->format;
            if(originalRate<1000 || originalRate>768000 || channels<1 || channels>64)
                throw std::runtime_error("Invalid audio layout");
            check(swr_alloc_set_opts2(&res.swr,&mono,AV_SAMPLE_FMT_FLT,rate,&f->ch_layout,
                  AVSampleFormat(format),originalRate,0,nullptr),"Configure audio");
            check(swr_init(res.swr),"Initialize audio");
        }
        if(f->sample_rate!=originalRate || f->ch_layout.nb_channels!=channels || f->format!=format)
            throw std::runtime_error("Audio format changed midstream");
        auto expected=start+double(delivered)/rate;
        auto actual=d.timestamp(expected);
        if(std::abs(actual-expected)>.2) {
            while(send(nullptr,0)>0) {}
            delivered=0;
            start=actual;
        }
        send(const_cast<const uint8_t**>(f->extended_data),f->nb_samples);
        decoded=true;
    }
    if(!decoded) throw std::runtime_error("No decodable audio samples");
    while(send(nullptr,0)>0) {}
}

Image decodeStill(const string& path) {
    Input input(path);
    Decoder decoder(input,input.best(AVMEDIA_TYPE_VIDEO));
    if(!decoder.next()) throw Invalid("Image decoding failed.");
    auto image=convert(decoder.frame,decoder.stream,2304);
    if(decoder.next()) throw Invalid("Animated images are unsupported. Supply a static image.");
    return image;
}

void mediaFile(Job& job) {
    Input input(job.path);
    int v=input.best(AVMEDIA_TYPE_VIDEO),a=input.best(AVMEDIA_TYPE_AUDIO);
    if(v<0 && a<0) throw std::runtime_error("No readable audio or video tracks");
    if(v>=0 && (job.options.visual || job.options.ocr))
        job.runStage("video",[&]{video(job,input,v);});
    job.runStage("ocr",[&]{job.flush();});
    if(a>=0 && job.options.sound) job.runStage("sound",[&]{sounds(job,a);});
    if(a>=0 && job.options.speech) {
        if (!job.network.warm) job.network.release();
        job.runStage("speech",[&]{transcribe(job,a);});
    }
}
}
