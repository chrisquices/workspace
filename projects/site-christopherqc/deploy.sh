#!/bin/bash
set -euo pipefail

if [[ $# -ne 2 || $1 != --destination || -z $2 ]]; then
    echo "Usage: $0 --destination <directory or user@host:/path/to/site/>" >&2
    exit 2
fi

destination=$2
# Remote paths are passed through the SSH shell by macOS rsync.
remote='^([[:alnum:]_][[:alnum:]_.-]*@)?[[:alnum:]][[:alnum:]_.-]*:/[[:alnum:]_./-]*$'
if [[ $destination == *:* && ! $destination =~ $remote ]]; then
    echo "Invalid SSH destination. Use user@host:/path/to/site/." >&2
    exit 2
fi

project=$(cd "$(dirname "$0")" && pwd)
if ! "$project/build.sh" || [[ ! -s "$project/dist/index.html" ]]; then
    echo "Build failed. Nothing was uploaded." >&2
    exit 1
fi

if ! rsync --checksum -e ssh -- "$project/dist/index.html" "${destination%/}/"; then
    echo "Deployment failed. Could not copy dist/index.html." >&2
    exit 1
fi

printf 'Deployed %s/index.html\n' "${destination%/}"
