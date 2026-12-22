#!/usr/bin/env bash
set -eu

[[ $# -eq 1 && -n $1 ]] || { echo "Usage: $0 <project-directory>" >&2; exit 2; }
here=$(cd -- "$(dirname -- "$0")" && pwd -P)
cd -- "$1"
[[ -f composer.json && -f bootstrap/app.php ]] || exit 0
exec "$here/../../vendor/bin/deptrac" analyse --config-file="$here/config/deptrac.php" --no-cache --no-progress
