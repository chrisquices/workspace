#!/bin/bash
set -eu
export PATH=/usr/bin:/bin:/usr/sbin:/sbin
unset PYTHONPATH PYTHONHOME
cd "$(dirname "$0")"
exec python3 -B -s src/tools/build.py
