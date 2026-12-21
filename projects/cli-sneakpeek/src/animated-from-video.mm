#include "animated-preview.hpp"
#include "video.hpp"

#include <algorithm>
#include <cmath>
#include <limits>

namespace sneakpeek {

Response SneakPeek::run_animated_from_video(
    arg_input<Text> input, arg_output<Text> output, arg_overwrite_output<bool> overwrite, arg_type<Text> type,
    arg_width<Integer> width, arg_height<Integer> height, arg_fit<Text> fit, arg_quality<Integer> quality,
    arg_start_time<double> start, arg_end_time<double> end, arg_cut_count<Integer> count,
    arg_cut_duration<double> duration, arg_frames_per_second<Integer> fps) {
    StaticPreview preview{input, output, overwrite, type, width, height, fit, quality};
    if (auto error = preview.prepare()) return *error;
    VideoReader video(preview);
    if (auto error = video.open()) return *error;
    if (const auto length = video.duration(); length && end.value > *length) {
        // ffprobe reports seconds to six decimals. Accept that same endpoint
        // when the last frame ends between two microseconds.
        constexpr double microseconds = 1'000'000;
        if (end.value > std::round(*length * microseconds) / microseconds) {
            return Response::failure(ErrorId::InvalidRange, "--end-time exceeds the video duration of " +
                                     std::to_string(*length) + " seconds.");
        }
    }

    // Each cut starts at the beginning of an equal part of the source range.
    const double spacing = (end.value - start.value) / count.value;
    if (std::fma(count.value, duration.value, start.value) >
        std::nextafter(end.value, std::numeric_limits<double>::infinity())) {
        return Response::failure(ErrorId::InvalidRange,
            "--cut-count times --cut-duration must fit between --start-time and --end-time.");
    }
    const double samples = std::round(duration.value * fps.value);
    if (samples * count.value > std::numeric_limits<int>::max()) {
        return Response::failure(ErrorId::InvalidRange, "The requested animation has too many WebP frames.");
    }
    const auto frames = static_cast<int>(samples);
    WebPAnimation animation(count.value * frames);
    for (Integer cut = 0; cut < count.value; ++cut) {
        const double first = std::fma(cut, spacing, start.value);
        video.begin_cut(first, std::min(first + duration.value, end.value));
        for (int i = 0; i < frames; ++i) {
            const double seconds = first + double(i) / fps.value;
            if (auto error = video.capture(seconds)) return *error;
            const double until = i + 1 == frames ? (cut + 1) * duration.value
                                                 : cut * duration.value + double(i + 1) / fps.value;
            if (auto error = animation.append(video.image(), until)) return *error;
        }
    }
    return animation.save(preview);
}

}
