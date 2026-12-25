#include "static-preview.hpp"
#include "waveform.hpp"

#include <array>
#include <charconv>
#include <cmath>

namespace sneakpeek {
namespace {

using Color = std::array<std::uint8_t, 4>;

Color color(Text hex) {
    Color result{0, 0, 0, 255};
    for (std::size_t i = 1; i < hex.size(); i += 2) {
        std::from_chars(hex.data() + i, hex.data() + i + 2, result[i / 2], 16);
    }
    return result;
}

}

Response SneakPeek::run_waveform_image_from_audio(
    arg_operation<Text> operation, arg_input<Text> input, arg_output<Text> output, arg_overwrite_output<bool> overwrite,
    arg_width<Integer> width, arg_height<Integer> height, arg_quality<Integer> quality,
    arg_start_time<double> start, arg_end_time<double> end, arg_waveform_color<Text> foreground,
    arg_background_color<Text> background) {
    StaticPreview preview{input, output, overwrite, operation, width, height, {}, quality};
    if (auto error = preview.prepare()) return *error;
    std::vector<Peak> peaks(width.value);
    Waveform waveform{width.value};
    auto collect = [&](Integer point, Peak peak) -> std::optional<Response> {
        peaks[point] = peak;
        return std::nullopt;
    };
    if (auto error = waveform.read(preview, start.value, end.value, collect)) return *error;

    const Layout bounds{static_cast<int>(width.value), static_cast<int>(height.value), {}, 0};
    const auto stroke = color(foreground.value);
    std::vector<Color> pixels(width.value * height.value, color(background.value));
    const auto row = [&](float amplitude) {
        return std::lround((1.0 - amplitude) * (bounds.height - 1) / 2);
    };
    for (int x = 0; x < bounds.width && !interrupted; ++x) {
        const auto bottom = row(peaks[x].minimum);
        for (auto y = row(peaks[x].maximum); y <= bottom; ++y) pixels[y * bounds.width + x] = stroke;
    }

    WebPImage image;
    if (auto error = preview.encode_rgba(pixels.front().data(), bounds, bounds.width * 4, image)) return *error;
    return preview.save_webp(image);
}

}
