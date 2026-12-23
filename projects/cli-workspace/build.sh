#!/bin/bash
set -eu
cd "$(dirname "$0")"
yaml=$(brew --prefix libyaml)
mkdir -p dist
clang++ -std=c++17 -O2 -Wall -Wextra -I../../vendor/native-cli/nlohmann_json/include \
  -I"$yaml/include" src/main.cpp "$yaml/lib/libyaml.a" -o dist/workspace
ln -sfn projects/cli-workspace/dist/workspace ../../workspace
