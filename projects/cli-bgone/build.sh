#!/bin/bash
set -eu
cd "$(dirname "$0")"
cache="$HOME/Library/Caches/cli-bgone"
python3.12 -m venv "$cache/venv"
python="$cache/venv/bin/python"
"$python" -m pip install --disable-pip-version-check --only-binary=:all: PyYAML==6.0.3 nlohmann_json==3.12.0
if [[ ! -f src/models/matting/fba.onnx || ! -f "$cache/coreml/model.mlmodel" || ! -f "$cache/coreml/weight.bin" ]]; then
    python3.12 -m venv "$cache/convert-env"
    "$python" -m pip install --only-binary=:all: --require-hashes -r src/tools/requirements.txt
    "$cache/convert-env/bin/python" -m pip install --only-binary=:all: --require-hashes -r src/tools/requirements-coreml.txt
    "$python" -B src/tools/prepare_models.py
fi
exec "$python" -B src/tools/build.py
