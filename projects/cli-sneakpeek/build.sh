#!/bin/bash
set -eu
export PATH=/usr/bin:/bin:/usr/sbin:/sbin
cd "$(dirname "$0")"
exec python3 src/tools/build.py "$@"
