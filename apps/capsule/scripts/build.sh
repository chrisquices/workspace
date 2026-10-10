#!/bin/sh
set -eu

cd "$(dirname "$0")/.."

for tool in docker c2w curl; do
    if ! command -v "$tool" >/dev/null 2>&1; then
        printf 'Missing build prerequisite: %s\n' "$tool" >&2
        exit 1
    fi
done

if ! docker info >/dev/null 2>&1; then
    printf 'Docker is installed but its engine is not available.\n' >&2
    exit 1
fi

mkdir -p build/web
docker build --platform linux/amd64 --tag capsule-alpine:dev .
c2w --to-js --target-arch=amd64 \
    --build-arg SOURCE_REPO=https://github.com/container2wasm/container2wasm \
    --build-arg SOURCE_REPO_VERSION=v0.8.4 \
    capsule-alpine:dev build/web/

curl --fail --location --retry 2 \
    https://raw.githubusercontent.com/container2wasm/container2wasm/v0.8.4/examples/emscripten-simple/htdocs/index.html \
    --output build/web/index.html
curl --fail --location --retry 2 \
    https://raw.githubusercontent.com/container2wasm/container2wasm/v0.8.4/LICENSE \
    --output build/web/LICENSE-container2wasm

printf 'Browser artifact created in build/web. Run make serve.\n'
