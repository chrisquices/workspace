#pragma once
#include "look.hpp"
#include <onnxruntime_cxx_api.h>

namespace look {
struct Network {
    Resource weights;
    Ort::Session session{nullptr};
    explicit Network(string_view key);
};
} // namespace look
