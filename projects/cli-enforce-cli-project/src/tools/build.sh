#!/bin/bash
set -euo pipefail

cd "$(dirname "$0")/../.."
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
export PYINSTALLER_CONFIG_DIR="$work/cache"
node=$(command -v node)
jsonata=$(dirname "$(node -p 'require.resolve("jsonata")')")
imports=()
for file in src/helpers/*.py; do
    module=${file##*/}
    imports+=(--hidden-import "helpers.${module%.py}")
done

python3 -m PyInstaller --onefile --name enforce-cli-project --target-arch arm64 \
    --log-level WARN --workpath "$work/build" --specpath "$work" --distpath "$work/output" \
    --paths "$PWD/src" "${imports[@]}" --collect-data jsonschema_specifications --collect-binaries clang \
    --add-data "$PWD/contract.yaml:cli-enforce-cli-project" \
    --add-data "$PWD/src/rules/*.py:rules" \
    --add-data "$PWD/src/helpers/command-line.json:helpers" \
    --add-data "$PWD/src/helpers/cli-contract.schema.yaml:helpers" \
    --add-data "$PWD/src/helpers/resolve-expressions.mjs:helpers" \
    --add-binary "$node:runtime" \
    --add-data "$(dirname "$node")/../LICENSE:runtime" \
    --add-data "$jsonata/jsonata.js:node_modules/jsonata" \
    --add-data "$jsonata/package.json:node_modules/jsonata" \
    --add-data "$jsonata/LICENSE:node_modules/jsonata" \
    "$PWD/src/main.py"

binary="$work/output/enforce-cli-project"
/usr/bin/codesign --verify --strict "$binary"
[[ ! -L dist && ! -L dist/enforce-cli-project && ! -d dist/enforce-cli-project ]]
mkdir -p dist
mv -f "$binary" dist/enforce-cli-project
