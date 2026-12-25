#include "audio.hpp"
#include "cuts.hpp"
#include "mp3.hpp"

#include <algorithm>

namespace sneakpeek {
namespace {

std::optional<Response> encode_sample(AudioReader& audio, Cuts cuts, int bitrate, OutputFiles::Writer& writer) {
    while (!interrupted) {
        cuts.end = audio.end;
        // Removing encoder padding can shorten the range. Allow only the
        // half-microsecond rounding of a reported timestamp.
        if (!cuts.fits(audio.end + 0.5 / AV_TIME_BASE)) {
            return Response::failure(ErrorId::InvalidRange, "The requested cuts exceed the playable audio duration of " +
                                     std::to_string(audio.end) + " seconds.");
        }
        const auto last = audio.sample_at(cuts.end);
        Integer cut = 0;
        Mp3Encoder encoder;
        if (auto error = encoder.open(writer, audio.frame(), bitrate)) return error;
        while (!interrupted) {
            const Integer next = audio.next_position();
            while (cut < cuts.count) {
                const double start = cuts.at(cut);
                const Integer first = audio.sample_at(start);
                if (first >= next) break;
                const Integer limit = audio.sample_at(std::min(start + cuts.duration, cuts.at(cut + 1)));
                const Integer from = std::max(first, audio.position);
                const Integer to = std::min(next, limit);
                if (from >= to) return Response::failure(ErrorId::InvalidRange, "An audio cut contains no samples.");
                if (auto error = encoder.append(audio.frame(), from - audio.position, to - from)) return error;
                if (limit > next) break;
                ++cut;
            }
            if (cut == cuts.count && (!audio.needs_end_check() || next >= last)) return encoder.finish();
            if (auto error = audio.advance()) return error;
            if (audio.position == 0) {
                // The decoded endpoint changed the spacing. Replace the staged attempt.
                if (auto error = writer.reset()) return error;
                break;
            }
        }
    }
    return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
}

}

Response SneakPeek::run_sample_from_audio(
    arg_operation<Text> operation, arg_input<Text> input, arg_output<Text> output, arg_overwrite_output<bool> overwrite,
    arg_start_time<double> start, arg_end_time<double> end, arg_bitrate<Integer> bitrate,
    arg_cut_count<Integer> count, arg_cut_duration<double> duration) {
    Preview preview{input, output, overwrite, operation};
    if (auto error = preview.prepare()) return *error;
    const Cuts cuts{start.value, end.value, count.value, duration.value};
    if (auto error = cuts.validate()) return *error;
    AudioReader audio(preview);
    if (auto error = audio.open(start.value, end.value)) return *error;

    const fs::path path(output.value);
    OutputFiles files(preview.source, overwrite.value);
    if (auto error = files.open(path.parent_path())) return *error;
    const auto generate = [&](OutputFiles::Writer& writer) {
        return encode_sample(audio, cuts, bitrate.value, writer);
    };
    if (auto error = files.stage(path.filename(), generate)) return *error;
    if (auto error = files.publish()) return *error;
    return Response::success({{"type", operation.value}, {"input", input.value}, {"format", "mp3"},
                              {"outputs", {output.value}}});
}

}
