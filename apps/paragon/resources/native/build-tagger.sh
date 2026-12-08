#!/bin/sh
set -eu

sdk=${1:?Pass the directory containing the ONNX Runtime C++ headers.}
source_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd -P)
bin_dir="$source_dir/bin/macos-arm64"
runtime_dir="$source_dir/lib/macos-arm64/onnxruntime"

mkdir -p "$bin_dir"
if [ ! -e "$runtime_dir/libonnxruntime.1.dylib" ]; then
    ln -s libonnxruntime.dylib "$runtime_dir/libonnxruntime.1.dylib"
fi
binary=$(mktemp "$bin_dir/tagger.XXXXXX")
trap 'rm -f "$binary"' EXIT
clang++ -arch arm64 -std=c++20 -O2 -fobjc-arc -mmacosx-version-min=14.0 -I "$sdk" \
    "$source_dir/tagger.mm" "$source_dir/tagger-worker.mm" "$runtime_dir/libonnxruntime.1.dylib" \
    -Wl,-rpath,@executable_path/../../lib/macos-arm64/onnxruntime \
    -framework Foundation -framework CoreGraphics -framework ImageIO -o "$binary"
chmod 755 "$binary"
mv "$binary" "$bin_dir/tagger"
