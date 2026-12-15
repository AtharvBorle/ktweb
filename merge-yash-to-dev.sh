#!/bin/bash
# ==============================================================================
# Automated Safe Git Merge Script: yash_dev3 -> dev
# Supports:
#   - GitHub PR + Auto-Merge via `gh` CLI (if authenticated and USE_GH_PR=true)
#   - Direct safe Git merge (`--no-ff`) with conflict abort & build check
# ==============================================================================

set -euo pipefail

SOURCE_BRANCH="${SOURCE_BRANCH:-yash_dev3}"
TARGET_BRANCH="${TARGET_BRANCH:-dev}"
USE_GH_PR="${USE_GH_PR:-false}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "========================================================"
echo "Auto-Merge: ${SOURCE_BRANCH} -> ${TARGET_BRANCH}"
echo "========================================================"

if [ ! -d ".git" ]; then
  echo "Error: Not a git repository: $SCRIPT_DIR"
  exit 1
fi

# Ensure working tree is clean before switching/merging branches
if [ -n "$(git status --porcelain)" ]; then
  echo "Error: Working tree has uncommitted changes. Commit or stash them first."
  git status -s
  exit 1
fi

ORIGINAL_BRANCH=$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo "$TARGET_BRANCH")

echo "[1/5] Fetching origin/${SOURCE_BRANCH} and origin/${TARGET_BRANCH}..."
git fetch origin "$SOURCE_BRANCH" "$TARGET_BRANCH"

AHEAD_COUNT=$(git rev-list --count "origin/${TARGET_BRANCH}..origin/${SOURCE_BRANCH}")
if [ "$AHEAD_COUNT" -eq 0 ]; then
  echo "Branch '${TARGET_BRANCH}' is already up to date with '${SOURCE_BRANCH}'."
  exit 0
fi
echo "Found ${AHEAD_COUNT} new commit(s) on origin/${SOURCE_BRANCH} to merge into ${TARGET_BRANCH}."

# Optional GitHub CLI PR Auto-Merge mode
if [ "$USE_GH_PR" = "true" ] && command -v gh &> /dev/null; then
  echo "[2/5] Using GitHub CLI PR auto-merge..."
  PR_URL=$(gh pr list --base "$TARGET_BRANCH" --head "$SOURCE_BRANCH" --state open --json url --jq '.[0].url // ""')
  if [ -z "$PR_URL" ]; then
    PR_URL=$(gh pr create \
      --base "$TARGET_BRANCH" \
      --head "$SOURCE_BRANCH" \
      --title "Auto-merge ${SOURCE_BRANCH} into ${TARGET_BRANCH}" \
      --body "Automated merge from \`${SOURCE_BRANCH}\` into \`${TARGET_BRANCH}\`.")
  fi
  gh pr merge "$PR_URL" --auto --merge || gh pr merge "$PR_URL" --merge
  echo "PR auto-merge processed: $PR_URL"
  exit 0
fi

echo "[2/5] Preparing local '${TARGET_BRANCH}' branch..."
git checkout -B "$TARGET_BRANCH" "origin/${TARGET_BRANCH}"

echo "[3/5] Merging origin/${SOURCE_BRANCH} into ${TARGET_BRANCH}..."
if ! git merge --no-ff "origin/${SOURCE_BRANCH}" -m "Merge branch '${SOURCE_BRANCH}' into ${TARGET_BRANCH}"; then
  echo "Error: Merge conflict detected between '${SOURCE_BRANCH}' and '${TARGET_BRANCH}'. Aborting merge cleanly."
  git merge --abort || true
  exit 1
fi

echo "[4/5] Running frontend build verification..."
if [ -f "frontend/scripts/build.js" ]; then
  node frontend/scripts/build.js
fi

echo "[5/5] Pushing updated '${TARGET_BRANCH}' to origin..."
git push origin "$TARGET_BRANCH"

if [ "$ORIGINAL_BRANCH" != "$TARGET_BRANCH" ] && git show-ref --verify --quiet "refs/heads/${ORIGINAL_BRANCH}"; then
  git checkout "$ORIGINAL_BRANCH" >/dev/null 2>&1 || true
fi

echo "========================================================"
echo "Successfully merged ${SOURCE_BRANCH} -> ${TARGET_BRANCH}!"
echo "========================================================"
