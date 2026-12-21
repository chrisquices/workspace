#!/bin/bash
set -euo pipefail

fail() {
  printf '%s\n' "$1" >&2
  exit 1
}

if [[ $# != 2 || "$1" != --project ]]; then
  printf 'Usage: ./publish \\\n  --project "cli-sneakpeek"\n' >&2
  exit 2
fi

project=$2
case "$project" in
  cli-sneakpeek) title=SneakPeek ;;
  *) fail "Unknown public project: $project" ;;
esac

cd "$(dirname "$0")"
owner=chrisquices
destination="git@github.com:$owner/$project.git"
message="Update $title from the Workspace monorepo"

[[ "$(git remote get-url origin)" == "git@github.com:$owner/workspace.git" ]] ||
  fail "Run publish from the Workspace repository."

previous=$(git ls-remote --refs "$destination" refs/heads/main | cut -f1) ||
  fail "Cannot access $owner/$project. Create the empty GitHub repository first or check your SSH access."

git fetch --quiet --no-tags --no-recurse-submodules --no-write-fetch-head \
  origin refs/heads/main:refs/remotes/origin/main
tree=$(git rev-parse --verify "refs/remotes/origin/main:projects/$project") ||
  fail "Could not find projects/$project on Workspace main."
[[ "$(git cat-file -t "$tree")" == tree ]] ||
  fail "projects/$project must be a folder tracked by Workspace."

if [[ -n "$previous" ]]; then
  git fetch --quiet --no-tags --no-recurse-submodules --no-write-fetch-head "$destination" "$previous"
  if [[ "$(git show -s --format='%T:%P:%B' "$previous")" == "$tree::$message" ]]; then
    printf '%s is already up to date.\n' "$title"
    exit 0
  fi
fi

snapshot=$(git -c user.name="$owner" -c user.email="$owner@users.noreply.github.com" \
  commit-tree "$tree" -m "$message")
git push --no-follow-tags --force-with-lease="refs/heads/main:$previous" \
  "$destination" "$snapshot:refs/heads/main"
printf 'Published %s to https://github.com/%s/%s\n' "$title" "$owner" "$project"
