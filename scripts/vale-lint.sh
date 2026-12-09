#!/usr/bin/env bash
# Run Vale prose linting over authored blog posts.
#
# Excludes AGENTS.md, CLAUDE.md, and README.md authoring docs, which contain
# intentional examples of banned words and frontmatter templates.
#
# Usage: scripts/vale-lint.sh [extra vale args]   (e.g. --output=line)
set -euo pipefail
cd "$(dirname "$0")/.."

if ! command -v vale >/dev/null 2>&1; then
  echo "vale not found. Install it (https://vale.sh/docs/install), then run: vale sync" >&2
  exit 127
fi

PINNED="$(tr -d '[:space:]' < .vale-version)"
ACTUAL="$(vale --version | awk '{print $3}')"
if [ -n "$PINNED" ] && [ "$ACTUAL" != "$PINNED" ]; then
  echo "vale $ACTUAL installed; .vale-version pins $PINNED — lint may differ from CI" >&2
fi

SYNC_MARKER="styles/.synced-for"
if [ ! -d styles/write-good ] || [ "$(cat "$SYNC_MARKER" 2>/dev/null)" != "$ACTUAL" ]; then
  vale sync
  printf '%s\n' "$ACTUAL" >"$SYNC_MARKER"
fi

exec vale \
  --glob='!src/content/blog/{AGENTS.md,CLAUDE.md,README.md}' \
  "$@" \
  src/content/blog
