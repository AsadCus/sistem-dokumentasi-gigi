#!/usr/bin/env bash
# Runs on the server. Points `current` back to the release before the live one (the newest 3 are
# kept). Database migrations are not undone, so only roll back across releases whose migrations
# are compatible; the deploy guide explains how to check.
#
# Usage: rollback.sh <app_dir>
set -euo pipefail

APP_DIR=${1:?app dir}
LIVE=$(basename "$(readlink "$APP_DIR/current")")
PREVIOUS=$(find "$APP_DIR/releases" -mindepth 1 -maxdepth 1 -type d -printf '%f\n' | sort | grep -B1 -x "$LIVE" | head -n 1)

if [ -z "$PREVIOUS" ] || [ "$PREVIOUS" = "$LIVE" ]; then
    echo "No release older than $LIVE to go back to." >&2
    exit 1
fi

ln -sfn "$APP_DIR/releases/$PREVIOUS" "$APP_DIR/current.next"
mv -Tf "$APP_DIR/current.next" "$APP_DIR/current"
echo "Live: release $PREVIOUS (was $LIVE)"
