#pragma once

#include "static-preview.hpp"

#include <webp/mux.h>

namespace sneakpeek {

class WebPAnimation {
    std::unique_ptr<WebPMux, decltype(&WebPMuxDelete)> mux{WebPMuxNew(), WebPMuxDelete};
    WebPImage animation;
    Integer elapsed = 0;
    const bool single;

public:
    explicit WebPAnimation(Integer frames) : single(frames == 1) {}

    std::optional<Response> append(const WebPImage& image, double until);
    Response save(const StaticPreview& preview);
};

}
