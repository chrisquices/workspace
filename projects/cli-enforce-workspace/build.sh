#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p dist
{
    for file in src/rules/*.cpp; do echo "#include \"$file\""; done
    echo 'namespace workspace { const Rule rules[] = {'
    awk '
        FNR == 1 { fix = "nullptr" }
        /^\/\/ @autofix/ { fix = "fix_" }
        /^void / {
            split($2, parts, /\(/)
            name = parts[1]
            print "{" name ", " (fix == "nullptr" ? fix : fix name) "},"
        }
    ' src/rules/*.cpp
    echo '}; }'
} > "$work/rules.hpp"
clang++ -std=c++20 -O2 -fobjc-arc -I. -Isrc/helpers -I"$work" src/main.cpp \
    src/helpers/*.cpp src/helpers/*.mm -framework Foundation -o "$work/enforce-workspace"
mv "$work/enforce-workspace" dist/enforce-workspace
