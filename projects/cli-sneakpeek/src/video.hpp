#pragma once

#include "static-preview.hpp"

struct AVCodecContext;
struct AVFormatContext;
struct AVFrame;
struct AVIOContext;
struct AVPacket;
struct AVStream;
struct SwsContext;

namespace sneakpeek {

// A reader owns one open video. Consecutive samples share the decoder and
// retain the next presentation timestamp so variable-rate frames stay in sync.
class VideoReader {
public:
    explicit VideoReader(StaticPreview& preview) : preview(preview) {}
    VideoReader(const VideoReader&) = delete;
    VideoReader& operator=(const VideoReader&) = delete;
    ~VideoReader();

    std::optional<Response> open();
    std::optional<double> duration() const;
    void begin_cut(double start, double end);
    std::optional<Response> capture(double seconds);
    const WebPImage& image() const { return encoded; }

private:
    StaticPreview& preview;
    AVIOContext* io = nullptr;
    AVFormatContext* input = nullptr;
    AVStream* stream = nullptr;
    AVCodecContext* decoder = nullptr;
    AVPacket* packet = nullptr;
    AVFrame* current = nullptr;
    AVFrame* next = nullptr;
    SwsContext* scaler = nullptr;
    WebPImage encoded;
    std::int64_t origin = 0;
    double period = 0, nextStart = 0, decodedEnd = 0;
    double cutStart = 0, cutEnd = 0;
    bool jump = true, sought = false, linear = false, changed = false;

    void close();
    int seek(double seconds);
    int decode_next();
    int select_frame(double seconds);
    std::optional<Response> render();
};

}
