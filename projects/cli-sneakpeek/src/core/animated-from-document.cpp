#include "document.hpp"

namespace sneakpeek {

Response SneakPeek::run_animated_from_document(
    arg_operation<Text> operation, arg_input<Text> input, arg_output<Text> output, arg_overwrite_output<bool> overwrite,
    arg_width<Integer> width, arg_height<Integer> height, arg_fit<Text> fit, arg_quality<Integer> quality,
    arg_page_number<Integer> page, arg_page_count<Integer> count, arg_page_duration<double> duration) {
    StaticPreview preview{input, output, overwrite, operation, width, height, fit, quality};
    return document::render(preview, {page.value, count.value, duration.value});
}

}
