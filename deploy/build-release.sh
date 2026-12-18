#!/usr/bin/env bash
# Builds a production release archive from the committed code (HEAD): PHP dependencies without
# dev packages, compiled frontend assets, and only the files the server needs. It works in a
# temporary copy, so the checkout it runs from is left untouched and uncommitted files are never shipped.
#
# Usage: deploy/build-release.sh <output.tar.gz>   (GIT_REF=<commit> builds another commit)
# Needs git, PHP 8.3+, Composer 2 and Node 22 (the server has no Node, so assets are built here).
set -euo pipefail

OUTPUT=$(realpath -m "${1:?usage: deploy/build-release.sh <output.tar.gz>}")
REPO=$(cd "$(dirname "$0")/.." && pwd)
BUILD=$(mktemp -d)
trap 'rm -rf "$BUILD"' EXIT

git -C "$REPO" archive "${GIT_REF:-HEAD}" | tar -x -C "$BUILD"
cd "$BUILD"

# The Wayfinder Vite plugin boots the app to generate route helpers, so the build needs an .env.
cp .env.example .env
composer install --no-interaction --prefer-dist --optimize-autoloader --no-progress
php artisan key:generate --no-interaction
npm ci --no-audit --no-fund
npm run build
composer install --no-interaction --prefer-dist --optimize-autoloader --no-dev --no-progress
rm -f .env

# storage/ is shared between releases on the server (photos live there), so it is not shipped.
tar -czf "$OUTPUT" \
    --exclude='./.github' --exclude='./.ai' --exclude='./.claude' \
    --exclude='./node_modules' --exclude='./tests' --exclude='./storage' \
    --exclude='./resources/js' --exclude='./resources/css' --exclude='./docs' \
    --exclude='./.env' --exclude='./database/*.sqlite' --exclude='./public/hot' --exclude='./vendor/*/*/.git' \
    .

echo "Release archive: $OUTPUT ($(du -h "$OUTPUT" | cut -f1)) from $(git -C "$REPO" rev-parse --short "${GIT_REF:-HEAD}")"
