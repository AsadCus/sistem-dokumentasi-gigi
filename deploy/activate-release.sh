#!/usr/bin/env bash
# Runs on the server. Unpacks a release next to the previous ones, connects it to the shared
# storage and .env, migrates, caches config/routes/views, then switches `current` to it in one
# step. The previous releases stay on disk (the newest 3 are kept) for a quick rollback.
#
# Layout (APP_DIR is outside public_html, so only public/ can be reached from the web):
#   APP_DIR/releases/<id>/   one folder per release
#   APP_DIR/shared/.env      production settings, never in Git
#   APP_DIR/shared/storage/  photos, logs, cache; survives every release
#   APP_DIR/current          symlink to the live release; the web root links to current/public
#
# Usage: activate-release.sh <app_dir> <release_id> <archive.tar.gz>
# release_id: <UTC yyyymmddHHMMSS>-<short sha>, e.g. 20261218093000-8efd711
# PHP_BIN overrides the PHP binary; otherwise deploy/php picks the account's PHP 8.3+.
set -euo pipefail

APP_DIR=${1:?app dir}
RELEASE_ID=${2:?release id}
ARCHIVE=${3:?archive}

SHARED="$APP_DIR/shared"
RELEASE="$APP_DIR/releases/$RELEASE_ID"

if [ ! -f "$SHARED/.env" ]; then
    echo "Missing $SHARED/.env. Run deploy/setup-server.sh first and fill in the settings." >&2
    exit 1
fi

rm -rf "$RELEASE"
mkdir -p "$RELEASE"
tar -xzf "$ARCHIVE" -C "$RELEASE"
chmod 755 "$RELEASE"
rm -f "$ARCHIVE"

# PHP 8.3+ as the account selected it (see deploy/php); PHP_BIN overrides it.
PHP="$RELEASE/deploy/php"
echo "Using $("$PHP" -r 'echo PHP_BINARY, " ", PHP_VERSION;')"

ln -sfn "$SHARED/storage" "$RELEASE/storage"
ln -sfn "$SHARED/.env" "$RELEASE/.env"

cd "$RELEASE"
"$PHP" artisan migrate --force --no-interaction
"$PHP" artisan optimize --no-interaction

# Switch in one rename so requests never see a half-copied release.
ln -sfn "$RELEASE" "$APP_DIR/current.next"
mv -Tf "$APP_DIR/current.next" "$APP_DIR/current"

# Keep the 3 newest releases (ids start with a UTC timestamp, so name order is age order).
find "$APP_DIR/releases" -mindepth 1 -maxdepth 1 -type d | sort | head -n -3 | xargs -r rm -rf
# Archives left behind by deploys that stopped before unpacking.
find "$APP_DIR/releases" -mindepth 1 -maxdepth 1 -name '*.tar.gz' -delete

echo "Live: release $RELEASE_ID"
