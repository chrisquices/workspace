#pragma once

#include <string>

int runTaggerWorker(const char* mode, const char* path, std::string (*tagImage)(const char*, const char*));
