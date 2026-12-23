#include "mp3.hpp"

#include <algorithm>
#include <cmath>

extern "C" {
#include <libavcodec/avcodec.h>
#include <libavformat/avformat.h>
#include <libavutil/intreadwrite.h>
#include <libswresample/swresample.h>
}

namespace sneakpeek {
namespace {

int mp3_rate(const AVCodec* codec, int source, int bitrate) {
    const void* supported = nullptr;
    if (avcodec_get_supported_config(nullptr, codec, AV_CODEC_CONFIG_SAMPLE_RATE, 0, &supported, nullptr) < 0 ||
        !supported) return 0;

    // MPEG-1, 2 and 2.5 have different CBR tables. LAME silently rounds
    // unsupported combinations, so choose a compatible rate before encoding.
    const int target = bitrate < 32 ? std::min(source, bitrate * 1000) : source;
    int best = 0;
    for (auto* rate = static_cast<const int*>(supported); *rate; ++rate) {
        if (*rate >= 32000 && (bitrate < 32 || bitrate == 144)) continue;
        if (*rate < 32000 && bitrate > 160) continue;
        if (*rate < 16000 && bitrate > 64) continue;
        if (!best || std::abs(*rate - target) < std::abs(best - target)) best = *rate;
    }
    return best;
}

int write_bytes(void* opaque, const std::uint8_t* bytes, int length) {
    auto& writer = *static_cast<OutputFiles::Writer*>(opaque);
    const int status = writer.write_bytes(bytes, length);
    return status ? AVERROR(status) : length;
}

std::int64_t seek_bytes(void* opaque, std::int64_t offset, int whence) {
    auto& writer = *static_cast<OutputFiles::Writer*>(opaque);
    whence &= ~AVSEEK_FORCE;
    if (whence == AVSEEK_SIZE) return writer.size;
    const auto position = writer.seek(offset, whence);
    return position < 0 ? AVERROR(errno) : position;
}

}

Mp3Encoder::~Mp3Encoder() {
    swr_free(&converter);
    av_frame_free(&frame);
    av_packet_free(&packet);
    avcodec_free_context(&encoder);
    avformat_free_context(output);
    if (io) av_freep(&io->buffer);
    avio_context_free(&io);
}

Response Mp3Encoder::failure(const char* message) const {
    if (interrupted) return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
    if (io && io->error < 0) return Response::failure(ErrorId::OutputFailed, "Cannot write the MP3 preview.");
    return Response::failure(ErrorId::PreviewFailed, message);
}

std::optional<Response> Mp3Encoder::open(OutputFiles::Writer& writer, const AVFrame* input, int bitrate) {
    const auto* codec = avcodec_find_encoder(AV_CODEC_ID_MP3);
    if (!codec) return Response::failure(ErrorId::HelperUnavailable, "The MP3 encoder is unavailable.");
    encoder = avcodec_alloc_context3(codec);
    frame = av_frame_alloc();
    packet = av_packet_alloc();
    if (!encoder || !frame || !packet) throw std::bad_alloc();

    encoder->sample_rate = mp3_rate(codec, input->sample_rate, bitrate);
    encoder->sample_fmt = AV_SAMPLE_FMT_FLTP;
    encoder->bit_rate = bitrate * 1000;
    encoder->time_base = {1, encoder->sample_rate};
    av_channel_layout_default(&encoder->ch_layout, std::min(2, input->ch_layout.nb_channels));
    if (!encoder->sample_rate || avcodec_open2(encoder, codec, nullptr) < 0 || encoder->frame_size <= 0) {
        return failure("Cannot start the MP3 encoder at the requested bitrate.");
    }

    const auto format = static_cast<AVSampleFormat>(input->format);
    if (swr_alloc_set_opts2(&converter, &encoder->ch_layout, encoder->sample_fmt, encoder->sample_rate,
                            &input->ch_layout, format, input->sample_rate, 0, nullptr) < 0 || swr_init(converter) < 0) {
        return failure("Cannot convert the audio for MP3 encoding.");
    }
    const bool planar = av_sample_fmt_is_planar(format);
    planes.resize(planar ? input->ch_layout.nb_channels : 1);
    stride = av_get_bytes_per_sample(format) * (planar ? 1 : input->ch_layout.nb_channels);
    frame->format = encoder->sample_fmt;
    frame->sample_rate = encoder->sample_rate;
    frame->nb_samples = encoder->frame_size;
    if (av_channel_layout_copy(&frame->ch_layout, &encoder->ch_layout) < 0 || av_frame_get_buffer(frame, 0) < 0) {
        return failure("Cannot allocate the MP3 sample buffer.");
    }

    if (avformat_alloc_output_context2(&output, nullptr, "mp3", nullptr) < 0) {
        return failure("Cannot prepare the MP3 output.");
    }
    auto* stream = avformat_new_stream(output, nullptr);
    if (!stream || avcodec_parameters_from_context(stream->codecpar, encoder) < 0) {
        return failure("Cannot prepare the MP3 audio stream.");
    }
    stream->time_base = encoder->time_base;

    // A seekable destination lets the muxer record encoder delay and padding
    // in the first MP3 frame after the final sample is known.
    constexpr int bufferSize = 64 * 1024;
    auto* buffer = static_cast<std::uint8_t*>(av_malloc(bufferSize));
    if (!buffer) throw std::bad_alloc();
    io = avio_alloc_context(buffer, bufferSize, 1, &writer, nullptr, write_bytes, seek_bytes);
    if (!io) {
        av_free(buffer);
        throw std::bad_alloc();
    }
    output->pb = io;
    output->flags |= AVFMT_FLAG_CUSTOM_IO | AVFMT_FLAG_BITEXACT;
    if (avformat_write_header(output, nullptr) < 0) return failure("Cannot start the MP3 file.");
    return std::nullopt;
}

std::optional<Response> Mp3Encoder::encode(AVFrame* block) {
    if (block) {
        for (int channel = 0; channel < block->ch_layout.nb_channels; ++channel) {
            auto* pcm = reinterpret_cast<float*>(block->data[channel]);
            for (int i = 0; i < filled; ++i) {
                if (!std::isfinite(pcm[i])) return failure("Invalid audio sample.");
                pcm[i] = std::clamp(pcm[i], -1.f, 1.f);
            }
        }
        block->pts = samples;
        block->nb_samples = filled;
        samples += filled;
        filled = 0;
    }
    if (avcodec_send_frame(encoder, block) < 0) return failure("Cannot encode the audio samples.");
    while (!interrupted) {
        const int status = avcodec_receive_packet(encoder, packet);
        if (status == (block ? AVERROR(EAGAIN) : AVERROR_EOF)) return std::nullopt;
        if (status < 0) return failure("Cannot finish encoding the MP3 frames.");
        // At low sample rates FFmpeg splits the initial delay across packets.
        // The MP3 muxer reads only the first delay for the gapless header.
        if (encoder->initial_padding > encoder->frame_size && packet->pts == -encoder->initial_padding) {
            std::size_t size = 0;
            auto* skip = av_packet_get_side_data(packet, AV_PKT_DATA_SKIP_SAMPLES, &size);
            if (!skip || size < 10) return failure("Cannot record the MP3 encoder delay.");
            AV_WL32(skip, encoder->initial_padding);
        }
        av_packet_rescale_ts(packet, encoder->time_base, output->streams[0]->time_base);
        const int written = av_write_frame(output, packet);
        av_packet_unref(packet);
        if (written < 0 || io->error < 0) return failure("Cannot write the MP3 frames.");
    }
    return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
}

std::optional<Response> Mp3Encoder::convert(const std::uint8_t* const* data, int count) {
    // Drain complete encoder frames. A partial frame carries across cuts,
    // so only the very end of the joined clip needs padding.
    while (!interrupted) {
        if (!filled && av_frame_make_writable(frame) < 0) return failure("Cannot prepare an MP3 frame.");
        std::uint8_t* destination[2]{};
        for (int channel = 0; channel < frame->ch_layout.nb_channels; ++channel) {
            destination[channel] = frame->data[channel] + filled * sizeof(float);
        }
        const int converted = swr_convert(converter, destination, encoder->frame_size - filled, data, count);
        if (converted < 0) return failure("Cannot resample the audio.");
        count = 0;
        filled += converted;
        if (filled < encoder->frame_size) return std::nullopt;
        if (auto error = encode(frame)) return error;
    }
    return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
}

std::optional<Response> Mp3Encoder::append(const AVFrame* input, int offset, int count) {
    for (std::size_t i = 0; i < planes.size(); ++i) {
        planes[i] = input->extended_data[i] + std::size_t(offset) * stride;
    }
    return convert(planes.data(), count);
}

std::optional<Response> Mp3Encoder::finish() {
    if (auto error = convert(nullptr, 0)) return error;
    if (filled) {
        if (auto error = encode(frame)) return error;
    }
    if (auto error = encode(nullptr)) return error;
    if (!samples || av_write_trailer(output) < 0) return failure("Cannot finalize the MP3 file.");
    avio_flush(io);
    if (interrupted || io->error < 0) return failure("Cannot finish writing the MP3 file.");
    return std::nullopt;
}

}
