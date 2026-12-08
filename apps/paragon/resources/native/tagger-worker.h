#pragma once

#include <string>

enum class TaggerModels : char { All = 'a', WdAndClip = 'w', PixAI = 'p' };

using TagImage = std::string (*)(const char*, const char*, TaggerModels);

int runTaggerWorker(const char* mode, const char* path, TaggerModels models, TagImage tagImage);
