#include "tiles.hpp"
#include "matting.hpp"
#include "network.hpp"
#include "profile.hpp"
#ifdef BGONE_PROFILE
#include "adaptive.hpp"
#include "io.hpp"
#include <cstdlib>
#include <fcntl.h>
#include <string_view>
#endif

namespace bgone {
using namespace tiles;

Plane tiles::restore(const Plane& mask, Grid output) {
    Plane result(output.count());
    for (int y = 0; y < output.height; ++y)
        for (int x = 0; x < output.width; ++x)
            result[output.index(x, y)] = sample(mask, output, x, y);
    return result;
}

static Plane predictMasks(const Image& image, Mode mode, size_t& calls, Plane& guide) {
    const size_t native = mode == Mode::max ? tiles::count(image.grid) : 0;
    const bool whole = native != 1; // A single native tile already sees the entire scene.
    size_t total = native + whole;
    Network network(Stage::segmentation);
    Plane input(3 * area);
    calls = 0;
    auto predict = [&](const Pixels& source, Tile tile, Plane& probabilities) {
        checkpoint();
        if (source.size() != tile.grid.count())
            throw std::runtime_error("Unexpected BiRefNet source dimensions.");
        mark("preprocess start", calls + 1);
        for (int v = 0; v < side; ++v) for (int u = 0; u < side; ++u) {
            const Pixel& p = source[tile.source(u, v)];
            for (int c = 0; c < 3; ++c)
                input[c * area + v * side + u] = normalized(p[c] / 255.f, c);
        }
        mark("BiRefNet input", calls + 1);
        network.run({input}, probabilities, ++calls, total);
        mark("BiRefNet prediction", calls);
#ifdef BGONE_PROFILE
        // Opt-in for graph parity only. The runner uses a new private directory per job.
        if (std::getenv("BGONE_CAPTURE")) {
            auto capture = [&](const char* name, const Plane& plane) {
                const auto path = name + std::to_string(calls) + ".f32";
                File file(open(path.c_str(), O_WRONLY | O_CREAT | O_EXCL | O_CLOEXEC, 0600),
                          "Creating tensor capture");
                writeAll(file.get(), plane.data(), plane.size() * sizeof(float), "Writing tensor capture");
                file.close("Closing tensor capture");
            };
            capture("input", input);
            capture("logits", probabilities);
        }
#endif
        std::transform(probabilities.begin(), probabilities.end(), probabilities.begin(), sigmoid);
        mark("activation", calls);
    };

    if (whole) {
        Plane frame(area);
        predict(image.resized.empty() ? image.pixels : image.resized, {{side, side}, 0, 0}, frame);
        if (!native) return frame;
        guide = std::move(frame);
        mark("whole-image guide");
    }
#ifdef BGONE_PROFILE
    if (const char* setting = std::getenv("BGONE_PROFILE_TILING"); setting && !guide.empty()) {
        const bool audit = std::string_view(setting) == "audit";
        if (!audit && std::string_view(setting) != "adaptive")
            throw std::runtime_error("Invalid Max tiling policy.");
        mark("tile plan start");
        const auto plan = adaptive::plan(image, guide);
        for (size_t n = 0; n < plan.size(); ++n) {
            const auto& d = plan[n];
            std::string event = d.from ? "reuse " : "keep ";
            event += d.reason;
            if (d.from) {
                event += " " + std::to_string(*d.from);
                if (!audit) --total;
            }
            mark(event.c_str(), n + 1);
        }
        mark("tile plan end");
        size_t index = 0;
        Plane saved;
        return merge(image.grid, [&](Tile tile, Plane& p) {
            const auto& decision = plan.at(index++);
            if (audit || !decision.from) predict(image.pixels, tile, p);
            if (decision.save) saved = p;
            if (!decision.from) return;
            const Plane& reuse = *decision.from == 0 ? guide : saved;
            if (audit) adaptive::compare(tile, guide, p, reuse, index);
            else {
                p = reuse;
                mark("tile reused", index);
            }
        });
    }
#endif
    return merge(image.grid, [&](Tile tile, Plane& p) { predict(image.pixels, tile, p); });
}

Plane segment(const Image& image, Mode mode, size_t& calls) {
    Plane guide;
    auto mask = predictMasks(image, mode, calls, guide);
    mark("BiRefNet released");
    checkpoint();
    // Restore once on the upright grid after releasing the session and
    // overlap weights. Every crop shares the same guide at each source pixel.
    if (!guide.empty()) {
        matting::applyGuide(image.grid, restore(guide, image.grid), mask);
        mark("guided mask");
    } else if (mode != Mode::max && !image.resized.empty()) {
        mask = restore(mask, image.grid);
        mark("mask restored");
    }
    return mask;
}

} // namespace bgone
