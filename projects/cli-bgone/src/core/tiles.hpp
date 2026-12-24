#pragma once
#include "core.hpp"
#include "profile.hpp"

namespace bgone::tiles {

constexpr int side = 1024;
constexpr int overlap = 192;
constexpr int step = side - overlap;
constexpr size_t area = side * side;

inline int64_t gaps(int length) {
    if (length <= 0) throw std::invalid_argument("Empty image axis.");
    return length <= side ? 0 : (int64_t(length) - side + step - 1) / step;
}

inline size_t count(Grid grid) {
    return (1 + gaps(grid.width)) * (1 + gaps(grid.height));
}

inline bool needsResize(Grid grid, Mode mode) {
    if (mode == Mode::max) return count(grid) > 1;
    return grid.width != side || grid.height != side;
}

inline std::vector<int> origins(int length) {
    const int64_t n = gaps(length);
    if (!n) return {(length - side) / 2};
    const int64_t span = length - side;
    std::vector<int> starts;
    for (int64_t i = 0; i <= n; ++i)
        starts.push_back(int((span * i + n / 2) / n));
    return starts;
}

struct Tile {
    Grid grid;
    int x, y;
    size_t source(int u, int v) const { return grid.edge(x + u, y + v); }
};

template<class Visit>
void each(Grid grid, Visit visit) {
    const auto xs = origins(grid.width), ys = origins(grid.height);
    for (int y : ys) for (int x : xs) visit(Tile{grid, x, y});
}

inline float weight(int local, int origin, int length) {
    int d = overlap;
    if (origin > 0) d = std::min(d, local + 1);
    if (origin + side < length) d = std::min(d, side - local);
    const float f = float(d) / overlap;
    return f * f * (3 - 2 * f);
}

// Prediction reads replicated edges. Accumulation never consumes that padding.
template<class Predict>
Plane merge(Grid grid, Predict predict) {
    Plane sum(grid.count()), coverage(grid.count()), tile(area);
    size_t tileNumber = 0;
    each(grid, [&](Tile current) {
        const int x = current.x, y = current.y;
        predict(current, tile);
        for (int v = std::max(0, -y); v < std::min(side, grid.height - y); ++v) {
            const float wy = weight(v, y, grid.height);
            for (int u = std::max(0, -x); u < std::min(side, grid.width - x); ++u) {
                const size_t i = grid.index(x + u, y + v);
                const float w = wy * weight(u, x, grid.width);
                sum[i] += tile[v * side + u] * w;
                coverage[i] += w;
            }
        }
        mark("tile merged", ++tileNumber);
    });
    for (size_t i = 0; i < sum.size(); ++i) {
        if (!std::isfinite(sum[i]) || !std::isfinite(coverage[i]) || coverage[i] <= 0)
            throw std::runtime_error("Invalid BiRefNet tile coverage.");
        sum[i] = std::clamp(sum[i] / coverage[i], 0.f, 1.f);
    }
    mark("merge normalized");
    return sum;
}

inline float sigmoid(float z) {
    if (!std::isfinite(z)) throw std::runtime_error("Nonfinite BiRefNet logit.");
    const float e = std::exp(-std::abs(z));
    return z >= 0 ? 1 / (1 + e) : e / (1 + e);
}

// Whole-image probabilities sampled at upright source pixel centers. The
// development tile planner can inspect a rectangle without restoring a frame.
inline float sample(const Plane& mask, Grid output, int x, int y) {
    auto center = [](int i, int length) {
        return std::clamp((i + .5) * side / length - .5, 0., double(side - 1));
    };
    const double u = center(x, output.width), v = center(y, output.height);
    const int left = int(u), right = std::min(left + 1, side - 1);
    const int top = int(v), bottom = std::min(top + 1, side - 1);
    auto row = [&](int j) {
        return std::lerp(mask[j * side + left], mask[j * side + right], float(u - left));
    };
    return std::lerp(row(top), row(bottom), float(v - top));
}

Plane restore(const Plane& mask, Grid output);

} // namespace bgone::tiles
