#!/bin/bash
set -euo pipefail
export PATH=/usr/bin:/bin:/usr/sbin:/sbin
cd "$(dirname "$0")"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p dist
shopt -s dotglob
for file in src/rules/*; do
    if [[ ! -f "$file" || -L "$file" || ! -s "$file" || "$file" != *.cpp ]]; then
        echo "Invalid rule file: $file" >&2
        exit 1
    fi
done
{
    for file in src/rules/*.cpp; do echo "#include \"$file\""; done
    echo 'namespace workspace { const Rule rules[] = {'
    awk -f src/tools/register-rules.awk src/rules/*.cpp
    echo '}; }'
} > "$work/rules.hpp"
python3 -m pip install --disable-pip-version-check --only-binary=:all: --no-deps --target "$work/packages" nlohmann_json==3.12.0 PyYAML==6.0.3
PYTHONPATH="$work/packages" python3 - > "$work/contract.hpp" <<'PYTHON'
import json, yaml
with open("contract.yaml") as source:
    print("constexpr char contractJson[] = " + json.dumps(json.dumps(yaml.safe_load(source))) + ";")
PYTHON
# Pinned libyaml static library for Apple silicon macOS 26.
hash=ccfa9b03cc309ee805fe13767172a1fb1698cbdda862919a883cdf052c60cb48
curl --proto '=https' --proto-redir '=https' -fsSL --retry 3 -H 'Authorization: Bearer QQ==' \
    "https://ghcr.io/v2/homebrew/core/libyaml/blobs/sha256:$hash" -o "$work/yaml.tar.gz"
echo "$hash  $work/yaml.tar.gz" | shasum -a 256 -c - >/dev/null
tar -xzf "$work/yaml.tar.gz" -C "$work" libyaml/0.2.7/include libyaml/0.2.7/lib/libyaml.a
yaml="$work/libyaml/0.2.7"
clang++ -I"$yaml/include" -I"$work/packages/nlohmann_json/include" -std=c++20 -O2 -fobjc-arc -I. -Isrc/helpers -I"$work" src/main.mm \
    src/helpers/*.cpp src/helpers/*.mm "$yaml/lib/libyaml.a" -framework Foundation -o "$work/lint-workspace"
mv "$work/lint-workspace" dist/lint-workspace
