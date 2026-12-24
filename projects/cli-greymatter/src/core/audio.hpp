#pragma once
#include "job.hpp"
namespace gm {
using Block = std::function<void(std::span<const float>,double)>;
void pcm(const string& path,int track,int rate,const Block& consume);
void sounds(Job& job,int track);
void transcribe(Job& job,int track);
}
