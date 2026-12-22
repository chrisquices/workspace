#!/usr/bin/env bash
set -eu

[[ $# -eq 1 && -n $1 ]] || { echo "Usage: $0 <project-directory>" >&2; exit 2; }
here=$(cd -- "$(dirname -- "$0")" && pwd -P)
cd -- "$1"
[[ -f package.json || . -ef "${here%/*}" ]] || exit 0
exec node "$here/scripts/apply-fixes.js" --folder "$(pwd -P)"
