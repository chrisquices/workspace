#!/bin/bash
set -euo pipefail
export PATH=/usr/bin:/bin:/usr/sbin:/sbin
cd "$(dirname "$0")"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cache="$HOME/Library/Caches/cli-lint-lib-project"
mkdir -p dist "$cache" "$work/bundle"
archive=node-v24.14.0-darwin-arm64.tar.gz
hash=a1a54f46a750d2523d628d924aab61758a51c9dad3e0238beb14141be9615dd3
if [[ ! -f "$cache/$archive" ]]; then
    curl -fsS --retry 3 "https://nodejs.org/dist/v24.14.0/$archive" -o "$work/$archive"
    echo "$hash  $work/$archive" | shasum -a 256 -c -
    mv "$work/$archive" "$cache/$archive"
fi
echo "$hash  $cache/$archive" | shasum -a 256 -c -
tar -xzf "$cache/$archive" -C "$work"
node="$work/${archive%.tar.gz}"
cp "$node/bin/node" "$work/bundle/"
cp src/runtimes/eslint/* "$work/bundle/"
"$node/bin/node" "$node/lib/node_modules/npm/bin/npm-cli.js" ci --prefix "$work/bundle" --ignore-scripts --no-audit --no-fund
(cd "$work/bundle" && ./node check-rule-files.js)
rm "$work/bundle/check-rule-files.js" "$work/bundle"/rules.eslint.*.js
COPYFILE_DISABLE=1 tar -czf "$work/tools.tgz" -C "$work/bundle" .
python3 -m pip install --disable-pip-version-check --only-binary=:all: --no-deps --target "$work/packages" nlohmann_json==3.12.0 PyYAML==6.0.3
PYTHONPATH="$work/packages" python3 -B src/tools/generate_contract.py "$work"
clang++ -std=c++20 -O2 -fobjc-arc -framework Foundation -I"$work" -I"$work/packages/nlohmann_json/include" src/main.mm \
    -Wl,-sectcreate,__DATA_CONST,__tools,"$work/tools.tgz" -o "$work/lint-lib-project"
codesign -f -s - "$work/lint-lib-project"
mv "$work/lint-lib-project" dist/
