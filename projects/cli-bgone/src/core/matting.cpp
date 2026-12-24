#include "matting.hpp"
#include "network.hpp"
#include "profile.hpp"
#include <numbers>

namespace bgone::matting {

constexpr double maxRadius = 40.;
constexpr float noSeed = 100000.f;

// Chamfer distance, with the same two sweeps and empty-class value in all stages.
static void propagate(Grid grid, Plane& d) {
    const auto [w, h] = grid;
    for (int dir : {1, -1}) {
        for (int y = dir > 0 ? 0 : h - 1; y >= 0 && y < h; y += dir) {
            checkpoint();
            for (int x = dir > 0 ? 0 : w - 1; x >= 0 && x < w; x += dir) {
                const int i = y * w + x, prev = i - dir * w;
                if (x - dir >= 0 && x - dir < w) d[i] = std::min(d[i], d[i - dir] + 1);
                if (y - dir < 0 || y - dir >= h) continue;
                d[i] = std::min(d[i], d[prev] + 1);
                constexpr float diagonal = std::numbers::sqrt2_v<float>;
                if (x > 0) d[i] = std::min(d[i], d[prev - 1] + diagonal);
                if (x + 1 < w) d[i] = std::min(d[i], d[prev + 1] + diagonal);
            }
        }
    }
}

template<class IsSeed>
Plane distances(Grid grid, IsSeed seed) {
    Plane d(grid.count());
    for (size_t i = 0; i < d.size(); ++i) d[i] = seed(i) ? 0.f : noSeed;
    propagate(grid, d);
    return d;
}

Plane distance(Grid grid, const Trimap& states, State seed) {
    return distances(grid, [&](size_t i) { return states[i] == seed; });
}

void applyGuide(Grid grid, const Plane& frame, Plane& native) {
    // A morphological opening on the lack of confident agreement isolates
    // conflicts wider than the largest FBA band. Narrow gaps keep native evidence.
    auto d = distances(grid, [&](size_t i) {
        return (frame[i] > high && native[i] > high) || (frame[i] < low && native[i] < low);
    });
    for (float& v : d) v = v > maxRadius ? 0.f : noSeed;
    propagate(grid, d);
    for (size_t i = 0; i < d.size(); ++i) {
        if (d[i] <= maxRadius && (frame[i] > high || frame[i] < low))
            native[i] = frame[i];
    }
}

Trimap guidance(Grid grid, Plane p) {
    const double radius = std::clamp(.009 * std::max(grid.width, grid.height), 8., maxRadius);
    Trimap states(p.size());
    for (size_t i = 0; i < p.size(); ++i)
        states[i] = p[i] < low ? State::background : p[i] > high ? State::foreground : State::unknown;

    // Only the two thresholds matter now. Reuse p for each distance sweep.
    // Background and unknown both seed the second sweep, so changing a
    // background pixel to unknown in the first cannot change that seed set.
    for (State candidate : {State::background, State::foreground}) {
        for (size_t i = 0; i < p.size(); ++i) p[i] = states[i] == candidate ? noSeed : 0.f;
        propagate(grid, p);
        for (size_t i = 0; i < p.size(); ++i)
            if (states[i] == candidate && p[i] <= radius) states[i] = State::unknown;
    }
    return states;
}

struct Refiner::Inference {
    const Plane fields[2];
    Plane rgb, trimap, norm, dist, result;
    Network network;

    Inference(Plane background, Plane foreground)
        : fields{std::move(background), std::move(foreground)},
          rgb(3 * area), trimap(2 * area), norm(3 * area), dist(6 * area), result(7 * area),
          network(Stage::matting) {}

    void predict(Patch patch, const Pixels& source, size_t tile, size_t total) {
        mark("FBA prepare", tile);
        for (int v = 0; v < side; ++v) for (int u = 0; u < side; ++u) {
            const size_t i = patch.source(u, v), z = v * side + u;
            for (int c = 0; c < 3; ++c) {
                const size_t plane = c * area + z;
                rgb[plane] = source[i][c] / 255.f;
                norm[plane] = normalized(rgb[plane], c);
            }
            for (int k = 0; k < 2; ++k) {
                const float d = fields[k][i];
                trimap[k * area + z] = d == 0;
                constexpr float sigma[] = {6.4f, 25.6f, 51.2f};
                for (int c = 0; c < 3; ++c) {
                    const float s = d / sigma[c];
                    dist[(3 * k + c) * area + z] = std::exp(-.5f * s * s);
                }
            }
        }
        mark("FBA input", tile);
        network.run({rgb, trimap, norm, dist}, result, tile, total);
        mark("FBA prediction", tile);
    }
};

Refiner::Refiner(const Image& source, const Trimap& guidance)
    : image(source), states(guidance), columns((image.grid.width + center - 1) / center) {}
Refiner::~Refiner() = default;
size_t Refiner::count() const {
    return columns * ((image.grid.height + center - 1) / center);
}

void Refiner::apply(size_t n, Pixels& output) {
    checkpoint();
    mark("FBA check", n + 1);
    const Patch patch{image.grid, int(n % columns) * center, int(n / columns) * center};
    bool needed = false;
    patch.owned([&](size_t i, int) { needed |= states[i] == State::unknown; });
    if (needed) {
        mark("FBA needed", n + 1);
        if (!fba) {
            auto background = distance(image.grid, states, State::background);
            auto foreground = distance(image.grid, states, State::foreground);
            mark("FBA distances");
            fba = std::make_unique<Inference>(std::move(background), std::move(foreground));
        }
        fba->predict(patch, image.pixels, n + 1, count());
    } else {
        mark("FBA skipped", n + 1);
    }
    patch.owned([&](size_t i, int z) {
        const auto& pixel = image.pixels[i];
        if (states[i] == State::unknown) {
            const auto* p = fba->result.data() + z;
            output[i] = compose(pixel, p[0], p + area, area);
        } else {
            output[i] = compose(pixel, states[i] == State::foreground ? 1.f : 0.f);
        }
    });
    mark("FBA center written", n + 1);
}

} // namespace bgone::matting

namespace bgone {

Pixels finish(const Image& image, Mode mode, Plane probabilities) {
    using namespace matting;
    const auto grid = image.grid;
    if (mode == Mode::fast) {
        Pixels output(grid.count());
        for (size_t i = 0; i < output.size(); ++i)
            output[i] = compose(image.pixels[i], probabilities[i]);
        return output;
    }

    const Trimap states = guidance(grid, std::move(probabilities));
    mark("guidance");
    Pixels output(grid.count());
    Refiner refiner(image, states);
    for (size_t n = 0; n < refiner.count(); ++n) refiner.apply(n, output);
    return output;
}

} // namespace bgone
