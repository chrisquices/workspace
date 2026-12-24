#pragma once

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <span>
#include <stdexcept>
#include <string>
#include <vector>

namespace bgone {

using Pixel = std::array<uint8_t, 4>;
using Pixels = std::vector<Pixel>;
using Plane = std::vector<float>;
static_assert(sizeof(Pixel) == 4);

enum class Mode { fast, balanced, max };

// Every subsequent grid index, row, plane and tile count fits even a signed
// 32-bit index. Multiplications for allocation and file offsets use size_t.
struct Grid {
    const int width, height;
    Grid(int64_t w, int64_t h) : width(checkAxis(w)), height(checkAxis(h)) {
        if (w * h > 40'000'000)
            throw std::runtime_error("Image exceeds 40,000,000 pixels.");
    }

    size_t count() const { return size_t(width) * height; }
    size_t index(int x, int y) const { return size_t(y) * width + x; }
    size_t edge(int x, int y) const {
        return index(std::clamp(x, 0, width - 1), std::clamp(y, 0, height - 1));
    }

private:
    static int checkAxis(int64_t n) {
        if (n <= 0 || n > 40'000'000)
            throw std::runtime_error("Invalid or oversized image dimensions.");
        return int(n);
    }
};

struct Image {
    Grid grid;
    Pixels pixels;
    Pixels resized;  // Only the whole-frame path needs a separate working copy.
};

inline float normalized(float value, int channel) {
    constexpr float mean[] = {.485f, .456f, .406f}, deviation[] = {.229f, .224f, .225f};
    return (value - mean[channel]) / deviation[channel];
}

inline Pixel compose(Pixel source, float matte, const float* rgb = nullptr, size_t stride = 1) {
    matte = std::clamp(matte, 0.f, 1.f);
    const auto alpha = uint8_t(std::lround(source[3] * matte));
    if (!alpha) return {};
    if (rgb && alpha < source[3]) {
        for (int c = 0; c < 3; ++c)
            source[c] = uint8_t(std::lround(255 * std::clamp(rgb[c * stride], 0.f, 1.f)));
    }
    source[3] = alpha;
    return source;
}

bool cancelled() noexcept;
void checkpoint();
Image decode(const std::string& path, Mode mode);
Plane segment(const Image& image, Mode mode, size_t& calls);
Pixels finish(const Image& image, Mode mode, Plane probabilities);

} // namespace bgone
