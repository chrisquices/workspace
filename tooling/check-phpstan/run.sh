#!/usr/bin/env bash
set -eu

[[ $# -eq 1 && -n $1 ]] || { echo "Usage: $0 <project-directory>" >&2; exit 2; }
here=$(cd -- "$(dirname -- "$0")" && pwd -P)
cd -- "$1"
if [[ . -ef "${here%/*}" ]]; then
    status=0
    "$here/../../vendor/bin/phpstan" analyse --configuration="$here/config/rules.neon.php" --no-progress || status=$?
    "$here/../../vendor/bin/phpstan" analyse --configuration="$here/config/phpstan.neon" --no-progress . || status=$?
    exit "$status"
fi
[[ -f composer.json && -f bootstrap/app.php ]] || exit 0
exec "$here/../../vendor/bin/phpstan" analyse --configuration="$here/config/laravel.neon" --no-progress
