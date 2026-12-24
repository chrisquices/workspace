#pragma once
#include "core.hpp"
#include <memory>

namespace bgone {

enum class Stage { segmentation, matting };

class Network {
    struct Runtime;
    std::unique_ptr<Runtime> runtime;
public:
    explicit Network(Stage stage);
    ~Network();
    void run(std::initializer_list<std::span<float>> inputs, Plane& result,
             size_t tile, size_t total);
};

} // namespace bgone
