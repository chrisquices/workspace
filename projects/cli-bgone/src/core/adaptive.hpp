#pragma once
// Development profiles and numerical replay only. The shipping CLI always
// evaluates the full grid.
#include "matting.hpp"
#include "tiles.hpp"
#include <cstdio>
#include <optional>

namespace bgone::adaptive {

struct Inspection {
    const char* reason;
    bool eligible;
};

inline matting::State classify(float p) {
    if (!std::isfinite(p) || p < 0 || p > 1) throw std::runtime_error("Invalid mask probability.");
    return p < matting::low ? matting::State::background :
           p > matting::high ? matting::State::foreground : matting::State::unknown;
}

// A slow monotone color ramp can be blank. A single-code reversal, even
// across a plateau, can be a strand or periodic texture the guide missed.
inline const char* detail(const Pixels& pixels, size_t start, int length, int stride) {
    int trend[3]{};
    for (int n = 1; n < length; ++n) {
        const size_t i = start + n * stride;
        for (int c = 0; c < 3; ++c) {
            const int delta = int(pixels[i][c]) - pixels[i - stride][c];
            if (std::abs(delta) > 1 || delta * trend[c] < 0) return "edge";
            if (delta) trend[c] = delta;
            if (n >= 16 && std::abs(int(pixels[i][c]) - pixels[i - 16 * stride][c]) >= 4)
                return "texture";
        }
    }
    return nullptr;
}

inline Inspection inspect(const Image& image, const Plane& guide, tiles::Tile tile) {
    // Include all overlapping samples and an extra FBA context border. Clip
    // to real source pixels so replicated padding never votes for a skip.
    const auto [w, h] = tile.grid;
    const int left = std::max(0, tile.x - matting::border);
    const int top = std::max(0, tile.y - matting::border);
    const int right = std::min(w, tile.x + tiles::side + matting::border);
    const int bottom = std::min(h, tile.y + tiles::side + matting::border);
    const auto first = classify(tiles::sample(guide, tile.grid, left, top));
    for (int y = top; y < bottom; ++y) {
        checkpoint();
        for (int x = left; x < right; ++x) {
            const auto state = classify(tiles::sample(guide, tile.grid, x, y));
            if (state == matting::State::unknown) return {"uncertain", false};
            if (state != first) return {"transition", false};
            if (image.pixels[tile.grid.index(x, y)][3] != 255) return {"alpha", false};
        }
    }

    // Check both axes at native resolution, including isoluminant detail.
    for (int y = top; y < bottom; ++y) {
        checkpoint();
        if (auto reason = detail(image.pixels, tile.grid.index(left, y), right - left, 1))
            return {reason, false};
    }
    for (int x = left; x < right; ++x) {
        checkpoint();
        if (auto reason = detail(image.pixels, tile.grid.index(x, top), bottom - top, w))
            return {reason, false};
    }
    return {first == matting::State::foreground ? "foreground" : "background", true};
}

// Confidence alone cannot justify replacing a crop with the restored guide.
// Require identical model inputs, including every replicated edge, before
// reusing probabilities in local 1024-square coordinates.
inline bool identical(const Image& image, tiles::Tile tile, const tiles::Tile* prior) {
    for (int v = 0; v < tiles::side; ++v) {
        checkpoint();
        for (int u = 0; u < tiles::side; ++u) {
            const auto& expected = prior ? image.pixels[prior->source(u, v)] : image.resized[v * tiles::side + u];
            if (image.pixels[tile.source(u, v)] != expected) return false;
        }
    }
    return true;
}

struct Decision {
    tiles::Tile tile;
    const char* reason;
    std::optional<size_t> from; // 0 is the guide, 1..N are row-major grid positions.
    bool save = false;
};

inline std::vector<Decision> plan(const Image& image, const Plane& guide) {
    if (guide.size() != tiles::area || image.resized.size() != tiles::area || image.pixels.size() != image.grid.count())
        throw std::runtime_error("Invalid Max planning input.");
    std::vector<Decision> result;
    size_t prior = 0;
    tiles::each(image.grid, [&](tiles::Tile tile) {
        const auto [reason, eligible] = inspect(image, guide, tile);
        Decision decision{tile, reason, std::nullopt};
        if (eligible) {
            if (identical(image, tile, nullptr)) decision.from = 0;
            else if (prior && identical(image, tile, &result[prior - 1].tile)) {
                decision.from = prior;
                result[prior - 1].save = true;
            } else {
                // Keep at most one native plane. Leave it untouched across
                // intervening detailed tiles and matches with the guide.
                prior = result.size() + 1;
            }
        }
        result.push_back(decision);
    });
    return result;
}

template<class Visit>
void aligned(tiles::Tile tile, const Plane& guide, Visit visit) {
    const auto [w, h] = tile.grid;
    for (int y = std::max(0, tile.y); y < std::min(h, tile.y + tiles::side); ++y) {
        checkpoint();
        for (int x = std::max(0, tile.x); x < std::min(w, tile.x + tiles::side); ++x) {
            const size_t offset = (y - tile.y) * tiles::side + x - tile.x;
            visit(offset, tiles::sample(guide, tile.grid, x, y));
        }
    }
}

inline void compare(tiles::Tile tile, const Plane& guide, const Plane& p, const Plane& reuse, size_t index) {
    double sum = 0, peak = 0;
    size_t count = 0, crossings = 0, changed = 0, different = 0;
    aligned(tile, guide, [&](size_t offset, float value) {
        const double delta = std::abs(double(p[offset]) - value);
        sum += delta;
        peak = std::max(peak, delta);
        ++count;
        crossings += (p[offset] >= .5f) != (value >= .5f);
        changed += classify(p[offset]) != classify(value);
        different += p[offset] != reuse[offset];
    });
    std::fprintf(stderr, "Tile audit %zu %zu %.9g %.9g %zu %zu %zu\n",
                 index, count, sum / count, peak, crossings, changed, different);
}

} // namespace bgone::adaptive
