#include "video-sheet.hpp"

#include <cmath>
#include <limits>
#include <vector>

namespace sneakpeek {
namespace {

std::string padded(Integer number, std::size_t width) {
    auto value = std::to_string(number);
    if (value.size() < width) value.insert(0, width - value.size(), '0');
    return value;
}

std::string cue_time(Integer ms) {
    return padded(ms / 3600000, 2) + ":" + padded(ms / 60000 % 60, 2) + ":" +
           padded(ms / 1000 % 60, 2) + "." + padded(ms % 1000, 3);
}

std::string url_name(const std::string& name) {
    constexpr char hex[] = "0123456789ABCDEF";
    std::string url;
    for (unsigned char c : name) {
        if ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') ||
            c == '-' || c == '_' || c == '.' || c == '~') {
            url += c;
        } else {
            url += '%';
            url += hex[c >> 4];
            url += hex[c & 15];
        }
    }
    return url;
}

}

Response SneakPeek::run_sprite_sheet_from_video(
    arg_operation<Text> operation, arg_input<Text> input, arg_output<Text> output, arg_overwrite_output<bool> overwrite,
    arg_tile_width<Dimension> width, arg_tile_height<Dimension> height, arg_fit<Text> fit, arg_quality<Integer> quality,
    arg_tile_rows<Integer> rows, arg_tile_columns<Integer> columns, arg_sampling_interval<double> interval) {
    StaticPreview preview{input, output, overwrite, operation, {width.value}, {height.value}, fit, quality,
                          constants_sprite_sheet_from_video::auto_longest_edge};
    if (auto error = preview.open_input()) return *error;
    const fs::path path(output.value);
    const auto parent = path.parent_path();
    const auto stem = path.stem().string();
    const auto index = parent / (stem + ".vtt");
    if (auto error = check_destination(AT_FDCWD, index, preview.source, overwrite.value)) return *error;

    VideoReader video(preview);
    if (auto error = video.open()) return *error;
    double length;
    if (auto error = video.track_duration(length)) return *error;
    if (!std::isfinite(length) || length <= 0 || length * 1000 >= double(std::numeric_limits<Integer>::max())) {
        return Response::failure(ErrorId::PreviewFailed, "Cannot determine the video duration for WebVTT.");
    }
    const Integer end = std::max<Integer>(1, std::llround(length * 1000));
    Integer samples = static_cast<Integer>(std::ceil(length / interval.value));
    // A sub-millisecond tail can round to the same time as the end of the
    // video. Merge it before sizing the grid to avoid an empty row or sheet.
    if (samples > 1 && std::llround((samples - 1) * interval.value * 1000) >= end) --samples;
    if (auto error = video.prepare_tiles()) return *error;
    VideoSheet sheet{preview.width.value, preview.height.value, columns.value};
    const Integer capacity = std::min(rows.value, sheet.max_rows()) * columns.value;
    OutputFiles files(preview.source, overwrite.value);
    if (auto error = files.open(parent)) return *error;
    std::vector<std::string> outputs;
    std::string vtt = "WEBVTT\n\n";
    std::vector<Integer> starts;

    // Wait for the next distinct sample before naming a full sheet. The first
    // sheet is numbered only if another sheet is actually needed.
    const auto finish = [&](Integer until, bool numbered) -> std::optional<Response> {
        const auto name = numbered ? stem + "." + padded(outputs.size() + 1, 3) + path.extension().string()
                                   : path.filename().string();
        WebPImage image;
        if (auto error = preview.encode_bitmap(sheet.bitmap.get(), sheet.bounds(starts.size()), image)) return error;
        sheet.bitmap.reset();
        if (auto error = files.stage(name, image.data.bytes, image.data.size)) return error;
        outputs.push_back((parent / name).string());

        const auto url = url_name(name) + "#xywh=";
        const auto dimensions = "," + std::to_string(sheet.width) + "," + std::to_string(sheet.height) + "\n\n";
        for (std::size_t i = 0; i < starts.size(); ++i) {
            if (interrupted) return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
            const auto stop = i + 1 < starts.size() ? starts[i + 1] : until;
            vtt += cue_time(starts[i]) + " --> " + cue_time(stop) + "\n";
            vtt += url + std::to_string(sheet.x(i)) + "," + std::to_string(sheet.y(i)) + dimensions;
        }
        starts.clear();
        return std::nullopt;
    };

    for (Integer i = 0; i < samples; ++i) {
        worker::progress(int(99.0 * i / samples));
        const double seconds = i * interval.value;
        const Integer time = std::llround(seconds * 1000);
        bool fresh;
        if (auto error = video.sample(seconds, fresh)) return *error;
        if (!fresh) continue;
        if (static_cast<Integer>(starts.size()) == capacity) {
            if (auto error = finish(time, true)) return *error;
        }
        if (starts.empty()) {
            if (auto error = sheet.allocate(std::min(capacity, samples - i))) return *error;
        }
        if (auto error = sheet.draw(starts.size(), [&](CGContextRef tile) { return video.draw_current(tile); })) {
            return *error;
        }
        starts.push_back(time);
    }

    if (starts.empty()) return Response::failure(ErrorId::PreviewFailed, "No video frames could be sampled.");
    if (auto error = finish(end, !outputs.empty())) return *error;
    if (auto error = files.stage(index.filename(), reinterpret_cast<const std::uint8_t*>(vtt.data()), vtt.size())) {
        return *error;
    }
    outputs.push_back(index.string());
    if (auto error = files.publish()) return *error;
    return Response::success({{"type", operation.value}, {"input", input.value}, {"format", "webp"}, {"outputs", outputs}});
}

}
