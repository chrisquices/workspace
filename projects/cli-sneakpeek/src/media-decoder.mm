#include "media-decoder.hpp"

extern "C" {
#include <libavcodec/avcodec.h>
#include <libavformat/avformat.h>
}

namespace sneakpeek {
namespace {

// FFmpeg has no URL protocols. Give it just the already-open input, with no filename hint.
int read_bytes(void* opaque, std::uint8_t* data, int length) {
    const auto& preview = *static_cast<StaticPreview*>(opaque);
    while (!interrupted) {
        const auto count = read(preview.file.fd, data, length);
        if (count == 0) return AVERROR_EOF;
        if (count > 0) return static_cast<int>(count);
        if (errno != EINTR) return AVERROR(errno);
    }
    return AVERROR_EXIT;
}

std::int64_t seek_bytes(void* opaque, std::int64_t offset, int whence) {
    const auto& preview = *static_cast<StaticPreview*>(opaque);
    whence &= ~AVSEEK_FORCE;
    if (whence == AVSEEK_SIZE) return preview.source.st_size;
    const auto result = lseek(preview.file.fd, offset, whence);
    return result < 0 ? AVERROR(errno) : result;
}

// The MOV demuxer can expose an HEIF or AVIF picture as an ordinary video track.
bool image_container(const AVFormatContext* input) {
    const auto* brand = av_dict_get(input->metadata, "major_brand", nullptr, 0);
    if (!brand) return false;
    const Text name(brand->value);
    return name == "mif1" || name == "msf1" || name == "avif" || name == "avis" ||
           name == "heic" || name == "heix" || name == "hevc" || name == "hevx" ||
           name == "heim" || name == "heis" || name == "hevm" || name == "hevs";
}

bool video_track(const AVStream* track) {
    constexpr int still = AV_DISPOSITION_ATTACHED_PIC | AV_DISPOSITION_TIMED_THUMBNAILS | AV_DISPOSITION_STILL_IMAGE;
    return track->codecpar->codec_type == AVMEDIA_TYPE_VIDEO && !(track->disposition & still);
}

}

void MediaDecoder::close() {
    av_frame_free(&frame);
    av_packet_free(&packet);
    avcodec_free_context(&decoder);
    avformat_close_input(&input);
    if (io) av_freep(&io->buffer);
    avio_context_free(&io);
    stream = nullptr;
}

bool MediaDecoder::read_failed() const { return io->error < 0; }

std::optional<Response> MediaDecoder::open(StaticPreview& preview, AVMediaType type) {
    const std::string kind = type == AVMEDIA_TYPE_AUDIO ? "audio" : "video";
    if (io) {
        close();
        if (lseek(preview.file.fd, 0, SEEK_SET) < 0) {
            return Response::failure(ErrorId::UnreadableInput, "Cannot rewind the " + kind + " file.");
        }
    }
    av_log_set_level(AV_LOG_QUIET);
    constexpr int bufferSize = 64 * 1024;
    auto* buffer = static_cast<std::uint8_t*>(av_malloc(bufferSize));
    if (!buffer) throw std::bad_alloc();
    io = avio_alloc_context(buffer, bufferSize, 0, &preview, read_bytes, nullptr, seek_bytes);
    if (!io) {
        av_free(buffer);
        throw std::bad_alloc();
    }
    input = avformat_alloc_context();
    if (!input) throw std::bad_alloc();
    input->pb = io;
    input->flags |= AVFMT_FLAG_CUSTOM_IO;
    input->io_open = [](AVFormatContext*, AVIOContext**, const char*, int, AVDictionary**) {
        return AVERROR(EPERM);
    };
    input->interrupt_callback.callback = [](void*) -> int { return interrupted; };
    if (avformat_open_input(&input, nullptr, nullptr, nullptr) < 0 ||
        avformat_find_stream_info(input, nullptr) < 0) {
        if (interrupted) return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
        if (read_failed()) return Response::failure(ErrorId::UnreadableInput, "Cannot read the " + kind + " file.");
        return Response::failure(ErrorId::UnsupportedInput, "The input is not a supported " + kind + " file.");
    }

    const AVCodec* codec = nullptr;
    const int index = av_find_best_stream(input, type, -1, -1, &codec, 0);
    if (index < 0 || (type == AVMEDIA_TYPE_VIDEO && (image_container(input) || !video_track(input->streams[index])))) {
        return Response::failure(ErrorId::UnsupportedInput, "The input has no supported " + kind + " track.");
    }
    stream = input->streams[index];
    for (unsigned i = 0; i < input->nb_streams; ++i) {
        auto* track = input->streams[i];
        if (type == AVMEDIA_TYPE_AUDIO && video_track(track)) {
            return Response::failure(ErrorId::UnsupportedInput, "Expected an audio file. The input contains video.");
        }
        if (track != stream) track->discard = AVDISCARD_ALL;
    }
    if (stream->time_base.num <= 0 || stream->time_base.den <= 0) {
        return Response::failure(ErrorId::PreviewFailed, "The " + kind + " track has no usable time base.");
    }

    decoder = avcodec_alloc_context3(codec);
    packet = av_packet_alloc();
    frame = av_frame_alloc();
    if (!decoder || !packet || !frame) throw std::bad_alloc();
    if (avcodec_parameters_to_context(decoder, stream->codecpar) < 0) {
        return Response::failure(ErrorId::PreviewFailed, "Cannot read the " + kind + " track parameters.");
    }
    decoder->pkt_timebase = stream->time_base;
    decoder->thread_count = 2;
    if (avcodec_open2(decoder, codec, nullptr) < 0) {
        return Response::failure(ErrorId::UnsupportedInput, "Cannot open the " + kind + " decoder.");
    }
    return std::nullopt;
}

int MediaDecoder::seek(Integer timestamp) {
    const int status = av_seek_frame(input, stream->index, timestamp, AVSEEK_FLAG_BACKWARD);
    if (status < 0) return status;
    avcodec_flush_buffers(decoder);
    av_frame_unref(frame);
    return 0;
}

int MediaDecoder::decode() {
    while (!interrupted) {
        int status = avcodec_receive_frame(decoder, frame);
        if (status == AVERROR(EAGAIN)) {
            status = av_read_frame(input, packet);
            if (status == AVERROR_EOF) {
                status = avcodec_send_packet(decoder, nullptr);
            } else if (status >= 0) {
                if (packet->stream_index == stream->index) status = avcodec_send_packet(decoder, packet);
                av_packet_unref(packet);
            }
            if (status < 0) return status;
            continue;
        }
        if (status < 0) return status;
        if ((frame->flags & AV_FRAME_FLAG_CORRUPT) || frame->decode_error_flags) return AVERROR_INVALIDDATA;
        return 0;
    }
    return AVERROR_EXIT;
}

}
