#!/usr/bin/env bash
set -eu

[[ $# -eq 1 && -n $1 ]] || { echo "Usage: $0 <project-directory>" >&2; exit 2; }
here=$(cd -- "$(dirname -- "$0")" && pwd -P)
cd -- "$1"
if [[ ! -f package.json && ( ! -f composer.json || ! -f bootstrap/app.php ) ]]; then
    echo "No Laravel or JavaScript project found in $PWD" >&2
    exit 2
fi

# Run every applicable checker even when an earlier one reports violations.
status=0
for tool in rector pint php-cs-fixer eslint phpstan deptrac; do
    "$here/../check-$tool/check.sh" "$PWD" || status=$?
done
exit "$status"
