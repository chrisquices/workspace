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
PYTHONPATH=../../vendor/sneakpeek-build python3 - > "$work/contract.hpp" <<'PYTHON'
import json, yaml
with open("contract.yaml") as source:
    print("constexpr char contractJson[] = " + json.dumps(json.dumps(yaml.safe_load(source))) + ";")
PYTHON
clang++ -I../../vendor/native-cli/nlohmann_json/include -std=c++20 -O2 -fobjc-arc -I. -Isrc/helpers -I"$work" src/main.mm \
    src/helpers/*.cpp src/helpers/*.mm -framework Foundation -o "$work/lint-workspace"
mv "$work/lint-workspace" dist/lint-workspace
