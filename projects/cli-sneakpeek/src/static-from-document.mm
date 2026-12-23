#include "document.hpp"

namespace sneakpeek {

Response SneakPeek::run_static_from_document(
    arg_input<Text> input, arg_output<Text> output, arg_overwrite_output<bool> overwrite, arg_type<Text> type,
    arg_width<Integer> width, arg_height<Integer> height, arg_fit<Text> fit, arg_quality<Integer> quality,
    arg_page_number<Integer> page) {
    StaticPreview preview{input, output, overwrite, type, width, height, fit, quality};
    return document::render(preview, {page.value, 1, std::nullopt});
}

}
