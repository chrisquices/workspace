#!/bin/bash
set -euo pipefail

# List the folder names under projects/ to publish, one per line.
projects=(
   "cli-sneakpeek"
)

fail() {
  printf '%s\n' "$1" >&2
  exit 1
}

if (( $# )); then
  printf 'Usage: composer publish:public-repos\n' >&2
  exit 2
fi

if (( ${#projects[@]} == 0 )); then
  printf 'No projects selected. Edit the projects array in %s.\n' "$0"
  exit 0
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

publish() {
  local project=$1 destination message listing previous tree snapshot
  destination="git@github.com:$owner/$project.git"
  message="Update $project from the Workspace monorepo"

  is_project "$project" || fail "No matching project folder: $project"
  [[ "$(printf '%s' "$destination" | tr '[:upper:]' '[:lower:]')" != "$origin" ]] ||
    fail "The destination cannot be the source repository."

  if ! tree=$(git rev-parse --verify --quiet "$source:projects/$project"); then
    printf 'Skipping %s. Push projects/%s to Workspace origin/main before publishing.\n' "$project" "$project"
    return 0
  fi
  [[ "$(git cat-file -t "$tree")" == tree ]] ||
    fail "projects/$project must be a folder tracked by Workspace."

  if ! listing=$(LC_ALL=C git ls-remote --refs "$destination" refs/heads/main 2>&1); then
    case "$listing" in
      *"Repository not found"*|*"repository "*" not found"*|*"does not appear to be a git repository"*)
        printf 'Skipping %s/%s. Repository not found or inaccessible.\n' "$owner" "$project"
        return 0
        ;;
    esac
    fail "$listing"
  fi

  # An existing repository with no main branch needs its first snapshot.
  previous=$(printf '%s\n' "$listing" | awk '$2 == "refs/heads/main" {print $1}')

  if [[ -n "$previous" ]]; then
    git fetch --quiet --no-tags --no-recurse-submodules --no-write-fetch-head "$destination" "$previous"
    if [[ "$(git show -s --format='%T:%P:%B' "$previous")" == "$tree::Update "*" from the Workspace monorepo" ]]; then
      printf '%s is already up to date.\n' "$project"
      return 0
    fi
  fi

  snapshot=$(git -c user.name="$owner" -c user.email="$owner@users.noreply.github.com" \
    commit-tree "$tree" -m "$message")
  git push --no-follow-tags --force-with-lease="refs/heads/main:$previous" \
    "$destination" "$snapshot:refs/heads/main"
  printf 'Published %s to https://github.com/%s/%s\n' "$project" "$owner" "$project"
}

cd "$(dirname -- "$0")"
cd "$(git rev-parse --show-toplevel)"
shopt -s dotglob

owner=chrisquices
origin=$(git remote get-url origin)
[[ "$origin" == "git@github.com:$owner/workspace.git" ]] ||
  fail "Run publish from the Workspace repository."

git fetch --quiet --no-tags --no-recurse-submodules --no-write-fetch-head \
  origin refs/heads/main:refs/remotes/origin/main
source=$(git rev-parse --verify refs/remotes/origin/main)

for project in "${projects[@]}"; do
  publish "$project"
done
