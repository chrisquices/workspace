#include "video.hpp"

namespace sneakpeek {

Response SneakPeek::run_static_from_video(
    arg_operation<Text> operation, arg_input<Text> input, arg_output<Text> output, arg_overwrite_output<bool> overwrite,
    arg_width<Dimension> width, arg_height<Dimension> height, arg_fit<Text> fit, arg_quality<Integer> quality,
    arg_timestamp<double> timestamp) {
    StaticPreview preview{input, output, overwrite, operation, width, height, fit, quality,
                          constants_static_from_video::auto_longest_edge};
    if (auto error = preview.prepare()) return *error;
    VideoReader video(preview);
    if (auto error = video.open()) return *error;
    if (auto error = video.capture(timestamp.value)) return *error;
    return preview.save_webp(video.image());
}

}
