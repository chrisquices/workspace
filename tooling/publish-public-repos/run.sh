#!/usr/bin/env bash
set -eu

exec bash "$(dirname -- "$0")/scripts/publish-public-repos.sh" "$@"
