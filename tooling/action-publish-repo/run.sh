#!/bin/bash
set -euo pipefail

fail() {
  printf '%s\n' "$1" >&2
  exit 1
}

if [[ $# != 2 || "$1" != --project ]]; then
  printf 'Usage: %s --project <folder-name>\n' "$0" >&2
  exit 2
fi

is_project() {
  local folder
  for folder in projects/*; do
    if [[ "$folder" == "projects/$1" && -d "$folder" && ! -L "$folder" ]]; then
      return 0
    fi
  done
  return 1
}

cd "$(dirname "$0")"
cd "$(git rev-parse --show-toplevel)"
shopt -s dotglob
project=$2
is_project "$project" || fail "No matching project folder: $project"

owner=chrisquices
destination="git@github.com:$owner/$project.git"
message="Update $project from the Workspace monorepo"

origin=$(git remote get-url origin)
[[ "$origin" == "git@github.com:$owner/workspace.git" ]] ||
  fail "Run publish from the Workspace repository."
[[ "$(printf '%s' "$destination" | tr '[:upper:]' '[:lower:]')" != "$origin" ]] ||
  fail "The destination cannot be the source repository."

git fetch --quiet --no-tags --no-recurse-submodules --no-write-fetch-head \
  origin refs/heads/main:refs/remotes/origin/main
tree=$(git rev-parse --verify "refs/remotes/origin/main:projects/$project") ||
  fail "Could not find projects/$project on Workspace main."
[[ "$(git cat-file -t "$tree")" == tree ]] ||
  fail "projects/$project must be a folder tracked by Workspace."

previous=$(git ls-remote --refs "$destination" refs/heads/main | cut -f1) ||
  fail "Cannot access $owner/$project. Create the empty GitHub repository first or check your SSH access."

if [[ -n "$previous" ]]; then
  git fetch --quiet --no-tags --no-recurse-submodules --no-write-fetch-head "$destination" "$previous"
  if [[ "$(git show -s --format='%T:%P:%B' "$previous")" == "$tree::Update "*" from the Workspace monorepo" ]]; then
    printf '%s is already up to date.\n' "$project"
    exit 0
  fi
fi

snapshot=$(git -c user.name="$owner" -c user.email="$owner@users.noreply.github.com" \
  commit-tree "$tree" -m "$message")
git push --no-follow-tags --force-with-lease="refs/heads/main:$previous" \
  "$destination" "$snapshot:refs/heads/main"
printf 'Published %s to https://github.com/%s/%s\n' "$project" "$owner" "$project"
