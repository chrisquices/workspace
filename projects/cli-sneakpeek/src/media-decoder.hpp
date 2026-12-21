#pragma once

#include "static-preview.hpp"

extern "C" {
#include <libavutil/avutil.h>
}

struct AVCodecContext;
struct AVFormatContext;
struct AVFrame;
struct AVIOContext;
struct AVPacket;
struct AVStream;

namespace sneakpeek {

class MediaDecoder {
public:
    MediaDecoder() = default;
    MediaDecoder(const MediaDecoder&) = delete;
    MediaDecoder& operator=(const MediaDecoder&) = delete;
    ~MediaDecoder() { close(); }

    std::optional<Response> open(StaticPreview& preview, AVMediaType type);
    int seek(Integer timestamp);
    int decode();
    bool read_failed() const;

    AVFormatContext* input = nullptr;
    AVStream* stream = nullptr;
    AVFrame* frame = nullptr;

private:
    void close();

    AVIOContext* io = nullptr;
    AVCodecContext* decoder = nullptr;
    AVPacket* packet = nullptr;
};

}
