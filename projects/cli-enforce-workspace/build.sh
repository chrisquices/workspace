#!/bin/bash
set -eu
cd "$(dirname "$0")"
if [[ ! -f src/main.cpp ]]; then
    echo "Cannot build enforce-workspace yet. Missing src/main.cpp." >&2
    exit 1
fi
mkdir -p dist
clang++ -std=c++20 -O2 -fobjc-arc -Isrc/helpers src/main.cpp \
    src/helpers/*.cpp src/helpers/*.mm src/rules/*.cpp \
    -framework Foundation -o dist/enforce-workspace
