#pragma once
#include "core.hpp"
#include <onnxruntime_cxx_api.h>

namespace gm {
struct Vision {
    virtual ~Vision()=default;
    virtual void registerOp(Ort::CustomOpDomain& domain)=0;
    static std::unique_ptr<Vision> create(Bytes weights);
};
}
