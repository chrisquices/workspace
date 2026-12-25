#include "media-decoder.hpp"
#include "static-preview.hpp"

extern "C" {
#include <libavformat/avformat.h>
}

namespace sneakpeek {
namespace {

const AVPacket* cover_art(const AVFormatContext* input) {
    const AVPacket* first = nullptr;
    for (unsigned i = 0; i < input->nb_streams; ++i) {
        const auto* track = input->streams[i];
        if (!(track->disposition & AV_DISPOSITION_ATTACHED_PIC) ||
            (track->disposition & AV_DISPOSITION_TIMED_THUMBNAILS)) continue;
        // FFmpeg labels ID3 and FLAC picture roles in the stream comment.
        const auto* role = av_dict_get(track->metadata, "comment", nullptr, 0);
        if (role && Text(role->value) == "Cover (front)") return &track->attached_pic;
        if (!first) first = &track->attached_pic;
    }
    return first;
}

}

Response SneakPeek::run_artwork_from_audio(
    arg_operation<Text> operation, arg_input<Text> input, arg_output<Text> output, arg_overwrite_output<bool> overwrite,
    arg_width<Integer> width, arg_height<Integer> height, arg_fit<Text> fit, arg_quality<Integer> quality) {
    StaticPreview preview{input, output, overwrite, operation, width, height, fit, quality};
    if (auto error = preview.open_input()) return *error;
    MediaDecoder audio;
    if (auto error = audio.open(preview, AVMEDIA_TYPE_AUDIO)) return *error;
    if (interrupted) return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
    if (audio.read_failed()) return Response::failure(ErrorId::UnreadableInput, "Cannot read the audio file.");

    const auto* picture = cover_art(audio.input);
    if (!picture) return Response::empty();
    if (!picture->data || picture->size <= 0 || (picture->flags & AV_PKT_FLAG_CORRUPT)) {
        return Response::failure(ErrorId::PreviewFailed, "Cannot read the embedded artwork.");
    }
    if (auto error = check_destination(AT_FDCWD, fs::path(output.value), preview.source, overwrite.value)) return *error;

    auto data = owned(CFDataCreateWithBytesNoCopy(nullptr, picture->data, picture->size, kCFAllocatorNull));
    if (!data) return Response::failure(ErrorId::PreviewFailed, "Cannot load the embedded artwork.");
    return preview.save_image(data.get(), ImageOrigin::Artwork);
}

}
