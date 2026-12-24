#include "diff.hpp"
extern "C" {
#include <libavformat/avformat.h>
#include <libavcodec/avcodec.h>
#include <libavutil/imgutils.h>
#include <libswscale/swscale.h>
#include <libswresample/swresample.h>
}

namespace look {
namespace {
struct Media {
    AVFormatContext *fmt = avformat_alloc_context();
    AVPacket *packet = av_packet_alloc();
    AVFrame *frame = av_frame_alloc();
    AVCodecContext *video = nullptr, *sound = nullptr;
    SwsContext *sws = nullptr;
    SwrContext *swr = nullptr;
    ~Media() {
        avcodec_free_context(&video);
        avcodec_free_context(&sound);
        av_frame_free(&frame);
        av_packet_free(&packet);
        avformat_close_input(&fmt);
        sws_freeContext(sws);
        swr_free(&swr);
    }
    int stream(AVMediaType type, AVCodecContext *&codec) {
        const AVCodec *decoder = nullptr;
        int index = av_find_best_stream(fmt, type, -1, -1, &decoder, 0);
        if (index < 0 || !decoder || (fmt->streams[index]->disposition & AV_DISPOSITION_ATTACHED_PIC))
            return -1;
        codec = avcodec_alloc_context3(decoder);
        if (!codec || avcodec_parameters_to_context(codec, fmt->streams[index]->codecpar) < 0)
            throw runtime_error("Invalid media stream");
        codec->max_pixels = 100000000;
        codec->thread_count = 2;
        if (avcodec_open2(codec, decoder, nullptr) < 0)
            throw runtime_error("Unsupported codec");
        return index;
    }
};

// Limit sampling density on long recordings without discarding the tail.
struct Audio {
    Digest pcm;
    vector<Sample> windows;
    Vec pending;
    int64_t n = 0, start = 0, step = 8000;
    void append(const float *p, int len, Record &r) {
        if (r.details)
            r.details->addAudio({p, size_t(len)});
        for (int i = 0; i < len; i++) {
            if (n < 320000 && n % 16 == 0)
                r.wave.push_back(int8_t(clamp(p[i] * 120.f, -127.f, 127.f)));
            if (n >= start)
                pending.push_back(p[i]);
            ++n;
            if (pending.size() == 16000) {
                windows.push_back({start / 16, pending});
                if (windows.size() >= 256) {
                    for (size_t j = 1; j < 128; j++)
                        windows[j] = move(windows[2 * j]);
                    windows.resize(128);
                    step *= 2;
                    start = windows.back().ms * 16;
                }
                start += step;
                if (start >= n)
                    pending.clear();
                else
                    pending.erase(pending.begin(), pending.begin() + 16000 - (n - start));
            }
        }
    }
    void finish(Record &r, Engine &engine) {
        if (n == 0)
            throw runtime_error("Empty audio stream");
        if (windows.empty()) {
            pending.resize(16000);
            windows.push_back({0, move(pending)});
        }
        r.duration = max(r.duration, (n + 15) / 16);
        if (r.details)
            r.details->addAudio({}, true);
        r.audioHash = pcm.finish();
        auto power = [](const Vec &v) { return inner_product(v.begin(), v.end(), v.begin(), 0.); };
        double peak = 0;
        for (auto &w : windows)
            peak = max(peak, power(w.v));
        for (auto &w : windows)
            if (power(w.v) > max(1e-12, peak * 1e-6))
                r.audio.push_back({w.ms, engine.run("audio", w.v)});
    }
};
} // namespace

bool media(Record &r, Engine &engine, bool detailed) {
    static const bool quiet = []() {
        av_log_set_level(AV_LOG_QUIET);
        return true;
    }();
    (void)quiet;
    Media m;
    if (!m.fmt || !m.frame || !m.packet)
        throw bad_alloc();
    // Only the explicitly supplied local file may be opened, even for playlists.
    auto path = fs::absolute(r.source).string();
    m.fmt->io_open = [](AVFormatContext *c, AVIOContext **dest, const char *url, int flags,
                        AVDictionary **opts) {
        if (c->pb || flags & AVIO_FLAG_WRITE || !url || !c->opaque || strcmp(url, (char *)c->opaque))
            return AVERROR(EACCES);
        return avio_open2(dest, url, flags, &c->interrupt_callback, opts);
    };
    m.fmt->opaque = path.data();
    if (avformat_open_input(&m.fmt, path.c_str(), nullptr, nullptr) < 0)
        return false;
    if (avformat_find_stream_info(m.fmt, nullptr) < 0)
        return false;
    int v = m.stream(AVMEDIA_TYPE_VIDEO, m.video), a = m.stream(AVMEDIA_TYPE_AUDIO, m.sound);
    if (v < 0 && a < 0)
        return false;
    r.kind = v >= 0 ? "video" : "audio";
    if (detailed) {
        r.details = make_unique<MediaDetails>();
        auto &d = *r.details;
        if (m.video) {
            d.width = m.video->width;
            d.height = m.video->height;
            d.videoCodec = avcodec_get_name(m.video->codec_id);
        }
        if (m.sound) {
            d.rate = m.sound->sample_rate;
            d.channels = m.sound->ch_layout.nb_channels;
            d.audioCodec = avcodec_get_name(m.sound->codec_id);
        }
        d.format = m.fmt->iformat->name;
        if (d.format.starts_with("mov,")) {
            auto brand = av_dict_get(m.fmt->metadata, "major_brand", nullptr, 0);
            string id = brand ? brand->value : "";
            d.format = id.starts_with("qt")    ? "MOV"
                       : id.starts_with("M4A") ? "M4A"
                       : id.starts_with("3gp") ? "3GP"
                                               : "MP4";
        } else if (d.format == "matroska,webm") {
            string ext = fs::path(r.source).extension().string();
            for (char &c : ext)
                if (c >= 'A' && c <= 'Z')
                    c += 'a' - 'A';
            d.format = ext == ".webm" ? "WEBM" : "MKV";
        }
        auto readTags = [&](const char *name, const AVDictionary *properties) {
            const AVDictionaryEntry *entry = nullptr;
            while ((entry = av_dict_iterate(properties, entry)))
                d.metadata[name][entry->key] = entry->value;
        };
        readTags("container", m.fmt->metadata);
        if (v >= 0)
            readTags("video", m.fmt->streams[v]->metadata);
        if (a >= 0)
            readTags("audio", m.fmt->streams[a]->metadata);
    }
    unsigned tracks = 0;
    for (unsigned i = 0; i < m.fmt->nb_streams; i++) {
        auto *stream = m.fmt->streams[i];
        if (!(stream->disposition & AV_DISPOSITION_ATTACHED_PIC))
            ++tracks;
    }
    const bool allTracks = tracks == unsigned((a >= 0) + (v >= 0));
    Audio audio;
    Digest visual;
    int64_t origin = AV_NOPTS_VALUE, interval = 500, next = 0;
    int frameIndex = 0;
    Bytes rgb(area * 3), packed;
    Vec mono;
    int rate = 0;
    auto pictureFrame = [&](AVFrame *f) {
        auto tb = m.fmt->streams[v]->time_base;
        auto pts = f->best_effort_timestamp;
        if (origin == AV_NOPTS_VALUE)
            origin = pts;
        int64_t ms = pts == AV_NOPTS_VALUE ? frameIndex * 40LL : av_rescale_q(pts - origin, tb, {1, 1000});
        int64_t end = ms + max<int64_t>(1, av_rescale_q(f->duration, tb, {1, 1000}));
        r.duration = max(r.duration, end);
        ++frameIndex;
        if (f->width <= 0 || f->height <= 0 || f->width > 100000000 / f->height)
            throw runtime_error("Invalid frame dimensions");
        auto fmt = AVPixelFormat(f->format);
        int bytes = av_image_get_buffer_size(fmt, f->width, f->height, 1);
        if (bytes <= 0 || bytes > 512000000)
            throw runtime_error("Unsupported frame layout");
        packed.resize(bytes);
        if (av_image_copy_to_buffer(packed.data(), bytes, f->data, f->linesize, fmt, f->width, f->height,
                                    1) != bytes)
            throw runtime_error("Cannot normalize video frame");
        int meta[] = {f->width, f->height, f->format, f->color_range, f->colorspace};
        visual.add(meta, sizeof(meta));
        visual.add(&ms, sizeof(ms));
        visual.add(&end, sizeof(end));
        visual.add(packed.data(), bytes);
        bool detail = false;
        if (r.details) {
            auto &t = r.details->video;
            t.duration = max(t.duration, end);
            detail = t.points.empty() || ms >= t.points.back().ms + t.step;
        }
        if (ms < next && !detail)
            return;
        m.sws = sws_getCachedContext(m.sws, f->width, f->height, fmt, side, side, AV_PIX_FMT_RGB24,
                                     SWS_BICUBIC, nullptr, nullptr, nullptr);
        uint8_t *dst[] = {rgb.data(), nullptr, nullptr, nullptr};
        int strides[] = {int(side * 3), 0, 0, 0};
        if (!m.sws || sws_scale(m.sws, f->data, f->linesize, 0, f->height, dst, strides) != side)
            throw runtime_error("Failed to scale video frame");
        if (detail)
            r.details->addVideo(ms, rgb);
        if (ms < next)
            return;
        r.frames.push_back({ms, engine.run("descriptor", pixels(rgb.data(), 3))});
        if (r.frames.size() >= 256) {
            for (size_t j = 1; j < 128; j++)
                r.frames[j] = move(r.frames[2 * j]);
            r.frames.resize(128);
            interval *= 2;
        }
        next = ms + interval;
    };
    auto soundFrame = [&](AVFrame *f) {
        if (!m.swr) {
            rate = f->sample_rate;
            AVChannelLayout target = AV_CHANNEL_LAYOUT_MONO;
            if (rate <= 0 ||
                swr_alloc_set_opts2(&m.swr, &target, AV_SAMPLE_FMT_FLT, 16000, &f->ch_layout,
                                    AVSampleFormat(f->format), rate, 0, nullptr) < 0 ||
                swr_init(m.swr) < 0)
                throw runtime_error("Invalid audio stream");
            int meta[] = {rate, f->ch_layout.nb_channels,
                          av_get_packed_sample_fmt(AVSampleFormat(f->format))};
            audio.pcm.add(meta, sizeof(meta));
        }
        int ch = f->ch_layout.nb_channels;
        auto fmt = AVSampleFormat(f->format);
        int width = av_get_bytes_per_sample(fmt);
        if (rate != f->sample_rate || ch != m.sound->ch_layout.nb_channels || fmt != m.sound->sample_fmt ||
            ch < 1 || ch > 64 || width < 1)
            throw runtime_error("Unsupported audio format change");
        if (av_sample_fmt_is_planar(fmt)) {
            packed.resize(size_t(f->nb_samples) * ch * width);
            for (int j = 0; j < f->nb_samples; j++)
                for (int k = 0; k < ch; k++)
                    memcpy(packed.data() + (size_t(j) * ch + k) * width,
                           f->extended_data[k] + size_t(j) * width, width);
            audio.pcm.add(packed.data(), packed.size());
        } else
            audio.pcm.add(f->extended_data[0], size_t(f->nb_samples) * ch * width);
        int cap = swr_get_out_samples(m.swr, f->nb_samples);
        if (cap < 0 || cap > 16000000)
            throw runtime_error("Invalid audio packet");
        mono.resize(cap);
        auto p = (uint8_t *)mono.data();
        int count = swr_convert(m.swr, &p, cap, f->extended_data, f->nb_samples);
        if (count < 0)
            throw runtime_error("Audio decoding failed");
        audio.append(mono.data(), count, r);
    };
    auto decode = [&](AVCodecContext *codec, AVPacket *packet) {
        int status = avcodec_send_packet(codec, packet);
        if (status < 0 && status != AVERROR_EOF)
            throw runtime_error("Corrupt media packet");
        while ((status = avcodec_receive_frame(codec, m.frame)) >= 0) {
            if (codec == m.video)
                pictureFrame(m.frame);
            else
                soundFrame(m.frame);
            av_frame_unref(m.frame);
        }
        if (status != AVERROR_EOF && status != AVERROR(EAGAIN))
            throw runtime_error("Corrupt media frame");
    };
    int rc;
    while ((rc = av_read_frame(m.fmt, m.packet)) >= 0) {
        if (m.packet->stream_index == v)
            decode(m.video, m.packet);
        if (m.packet->stream_index == a)
            decode(m.sound, m.packet);
        av_packet_unref(m.packet);
    }
    if (rc != AVERROR_EOF)
        throw runtime_error("Media read failed");
    if (m.video) {
        decode(m.video, nullptr);
        if (r.frames.empty())
            throw runtime_error("Empty video");
        r.decoded = visual.finish();
    }
    if (m.sound) {
        decode(m.sound, nullptr);
        if (m.swr) {
            mono.resize(4096);
            auto p = (uint8_t *)mono.data();
            int count;
            while ((count = swr_convert(m.swr, &p, 4096, nullptr, 0)) > 0)
                audio.append(mono.data(), count, r);
        }
        audio.finish(r, engine);
        if (!m.video)
            r.decoded = r.audioHash;
    }
    // A second track or subtitle could change the content outside our selected streams.
    if (!allTracks)
        r.decoded.clear();
    return true;
}
} // namespace look
