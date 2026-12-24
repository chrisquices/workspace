#pragma once
#include "core.hpp"
#include <memory>

namespace bgone::matting {
constexpr float low = .04f, high = .96f;
constexpr int side = 576, border = 64, center = side - 2 * border;
constexpr size_t area = side * side;

enum class State : uint8_t { background, unknown, foreground };
using Trimap = std::vector<State>;

Plane distance(Grid grid, const Trimap& states, State seed);
void applyGuide(Grid grid, const Plane& frame, Plane& native);
Trimap guidance(Grid grid, Plane probabilities);

struct Patch {
    Grid grid;
    int x, y;

    size_t source(int u, int v) const {
        return grid.edge(x + u - border, y + v - border);
    }

    template<class Visit> void owned(Visit visit) const {
        for (int j = y; j < std::min(y + center, grid.height); ++j)
            for (int i = x; i < std::min(x + center, grid.width); ++i)
                visit(grid.index(i, j), (j - y + border) * side + i - x + border);
    }
};

// The only writeable input to a patch is its destination. Frozen source
// pixels and global distances are shared even when visiting centers out of order.
class Refiner {
    struct Inference;
    const Image& image;
    const Trimap& states;
    const size_t columns;
    std::unique_ptr<Inference> fba;
public:
    Refiner(const Image& source, const Trimap& guidance);
    ~Refiner();
    size_t count() const;
    void apply(size_t n, Pixels& output);
};

} // namespace bgone::matting
