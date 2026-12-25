#include "waveform.hpp"

#include <charconv>

namespace sneakpeek {
namespace {

// Keep the shortest decimal that round-trips to the decoded float.
bool append_amplitude(std::string& buffer, float value) {
    char text[32];
    const auto number = std::to_chars(text, text + sizeof(text), value);
    if (number.ec != std::errc{}) return false;
    buffer.append(text, number.ptr);
    return true;
}

}

Response SneakPeek::run_waveform_data_from_audio(
    arg_operation<Text> operation, arg_input<Text> input, arg_output<Text> output, arg_overwrite_output<bool> overwrite,
    arg_start_time<double> start, arg_end_time<double> end, arg_waveform_points<Integer> points) {
    Preview preview{input, output, overwrite, operation};
    if (auto error = preview.prepare()) return *error;
    const fs::path path(output.value);
    OutputFiles files(preview.source, overwrite.value);
    if (auto error = files.open(path.parent_path())) return *error;

    // Even the shortest possible pair and its separator take six bytes.
    std::error_code spaceError;
    const auto space = fs::space(path.has_parent_path() ? path.parent_path() : ".", spaceError);
    if (!spaceError && static_cast<std::uintmax_t>(points.value) > space.available / 6) {
        return Response::failure(ErrorId::OutputFailed, "Not enough space for the requested --waveform-points.");
    }

    const auto generate = [&](OutputFiles::Writer& writer) -> std::optional<Response> {
        Waveform waveform{points.value};
        std::string buffer;
        const auto append = [&](Integer point, Peak peak) -> std::optional<Response> {
            if (point == 0) {
                if (auto failure = writer.reset()) return failure;
                buffer = "{\"peaks\":[";
            } else {
                buffer += ',';
            }
            buffer += '[';
            if (!append_amplitude(buffer, peak.minimum)) {
                return Response::failure(ErrorId::PreviewFailed, "Cannot encode a waveform minimum.");
            }
            buffer += ',';
            if (!append_amplitude(buffer, peak.maximum)) {
                return Response::failure(ErrorId::PreviewFailed, "Cannot encode a waveform maximum.");
            }
            buffer += ']';
            if (buffer.size() >= 64 * 1024) {
                if (auto failure = writer.append(buffer.data(), buffer.size())) return failure;
                buffer.clear();
            }
            return std::nullopt;
        };
        if (auto failure = waveform.read(preview, start.value, end.value, append)) return failure;
        buffer += "],\"duration\":" + nlohmann::json(waveform.duration).dump() +
                  ",\"points\":" + std::to_string(waveform.points) + "}\n";
        return writer.append(buffer.data(), buffer.size());
    };
    if (auto failure = files.stage(path.filename(), generate)) return *failure;
    if (auto failure = files.publish()) return *failure;
    return Response::success({{"type", operation.value}, {"input", input.value}, {"format", "json"},
                              {"outputs", {output.value}}});
}

}
