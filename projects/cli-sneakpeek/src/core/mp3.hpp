#pragma once

#include "output.hpp"

struct AVCodecContext;
struct AVFormatContext;
struct AVFrame;
struct AVIOContext;
struct AVPacket;
struct SwrContext;

namespace sneakpeek {

class Mp3Encoder {
public:
    Mp3Encoder() = default;
    Mp3Encoder(const Mp3Encoder&) = delete;
    Mp3Encoder& operator=(const Mp3Encoder&) = delete;
    ~Mp3Encoder();

    std::optional<Response> open(OutputFiles::Writer& writer, const AVFrame* input, int bitrate);
    std::optional<Response> append(const AVFrame* input, int offset, int count);
    std::optional<Response> finish();

private:
    AVCodecContext* encoder = nullptr;
    AVFormatContext* output = nullptr;
    AVIOContext* io = nullptr;
    AVFrame* frame = nullptr;
    AVPacket* packet = nullptr;
    SwrContext* converter = nullptr;
    std::vector<const std::uint8_t*> planes;
    int stride = 0, filled = 0;
    std::int64_t samples = 0;

    std::optional<Response> convert(const std::uint8_t* const* data, int count);
    std::optional<Response> encode(AVFrame* block);
    Response failure(const char* message) const;
};

}
