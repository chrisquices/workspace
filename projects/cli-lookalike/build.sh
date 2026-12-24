#!/bin/bash
set -eu
cd "$(dirname "$0")"
venv="$HOME/Library/Caches/cli-lookalike/venv"
python3.12 -m venv "$venv"
"$venv/bin/python" -m pip install --disable-pip-version-check -r src/tools/requirements.txt
export PATH="$venv/bin:$PATH"
exec "$venv/bin/python" -B src/tools/build.py
