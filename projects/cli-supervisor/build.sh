#!/bin/bash
set -euo pipefail
export PATH=/usr/bin:/bin:/usr/sbin:/sbin
cd "$(dirname "$0")"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cache="$HOME/Library/Caches/cli-supervisor"
mkdir -p "$cache" dist
sha=ccfa9b03cc309ee805fe13767172a1fb1698cbdda862919a883cdf052c60cb48
archive="$cache/$sha.tar.gz"
if [[ ! -f "$archive" ]]; then
    curl --proto '=https' --proto-redir '=https' -fsSL --retry 3 -H 'Authorization: Bearer QQ==' \
        "https://ghcr.io/v2/homebrew/core/libyaml/blobs/sha256:$sha" -o "$work/libyaml.tar.gz"
    echo "$sha  $work/libyaml.tar.gz" | shasum -a 256 -c -
    mv "$work/libyaml.tar.gz" "$archive"
fi
echo "$sha  $archive" | shasum -a 256 -c -
tar -xzf "$archive" -C "$work" libyaml/0.2.7/include libyaml/0.2.7/lib/libyaml.a
python3 -m pip install --disable-pip-version-check --only-binary=:all: --no-deps --target "$work/packages" nlohmann_json==3.12.0 PyYAML==6.0.3
PYTHONPATH="$work/packages" python3 -B src/tools/generate_contract.py "$work"
clang++ -std=c++20 -arch arm64 -mmacosx-version-min=26.0 -O2 -Wall -Wextra -Wpedantic -fobjc-arc \
    -I"$work" -Isrc/core -isystem "$work/packages/nlohmann_json/include" -isystem "$work/libyaml/0.2.7/include" \
    src/main.mm src/core/*.cpp src/core/*.mm "$work/libyaml/0.2.7/lib/libyaml.a" \
    -framework Foundation -framework CFNetwork -Wl,-dead_strip -o "$work/supervisor"
codesign --force --sign - --timestamp=none "$work/supervisor"
codesign --verify --strict "$work/supervisor"
mv -f "$work/supervisor" dist/supervisor
