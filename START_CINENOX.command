#!/bin/sh
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR" || exit 1
export PATH="/Users/umstevansathish/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:/Users/umstevansathish/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin:$PATH"
exec ./node_modules/.bin/electron .
