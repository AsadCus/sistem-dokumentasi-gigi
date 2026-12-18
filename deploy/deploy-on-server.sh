#!/usr/bin/env bash
# Runs on the server: fetches a commit from GitHub into APP_DIR/repo, builds a release from it
# on the server itself (deploy/build-release.sh) and activates it (deploy/activate-release.sh).
# For hosts where the release is not built in CI, e.g. a deploy started through the hosting API.
#
# Usage: deploy-on-server.sh <app_dir> [ref, default origin/main]
#   BUILD_PHP_DIR  folder with a PHP 8.3+ binary for the build, only if `php` is older,
#                  e.g. /opt/alt/php84/usr/bin on Hostinger
#   PHP_BIN        PHP for migrations and caches; use the same version as the website
set -euo pipefail

APP_DIR=${1:?app dir}
REF=${2:-origin/main}
REPO="$APP_DIR/repo"
LOCK="$APP_DIR/deploy.lock"

if ! mkdir "$LOCK" 2>/dev/null; then
    echo "Another deploy is running (remove $LOCK if it is stale)." >&2
    exit 1
fi
trap 'rmdir "$LOCK"' EXIT

git -C "$REPO" fetch --quiet origin
git -C "$REPO" checkout --quiet --detach "$REF"

# Build under the app folder: shared hosts often mount /tmp noexec, which stops esbuild (Vite).
export TMPDIR="$APP_DIR/build-tmp"
mkdir -p "$TMPDIR"
# Shared hosts cap processes per account; Tailwind's Rust engine (rayon) cannot start its thread pool there.
export RAYON_NUM_THREADS="${RAYON_NUM_THREADS:-1}"

RELEASE_ID="$(date -u +%Y%m%d%H%M%S)-$(git -C "$REPO" rev-parse --short HEAD)"
ARCHIVE="$APP_DIR/releases/$RELEASE_ID.tar.gz"

(
    if [ -n "${BUILD_PHP_DIR:-}" ]; then
        export PATH="$BUILD_PHP_DIR:$PATH"
    fi
    bash "$REPO/deploy/build-release.sh" "$ARCHIVE"
)
bash "$REPO/deploy/activate-release.sh" "$APP_DIR" "$RELEASE_ID" "$ARCHIVE"
