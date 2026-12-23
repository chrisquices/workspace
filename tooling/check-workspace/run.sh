#!/usr/bin/env bash
set -eu

exec python3 "$(dirname -- "$0")/scripts/validate-workspace.py" "$@"
