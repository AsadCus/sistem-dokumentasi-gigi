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
# PHP_BIN overrides the PHP command (Hostinger: e.g. /opt/alt/php84/usr/bin/php).
set -euo pipefail

APP_DIR=${1:?app dir}
RELEASE_ID=${2:?release id}
ARCHIVE=${3:?archive}
PHP=${PHP_BIN:-php}

SHARED="$APP_DIR/shared"
RELEASE="$APP_DIR/releases/$RELEASE_ID"

if [ ! -f "$SHARED/.env" ]; then
    echo "Missing $SHARED/.env. Run deploy/setup-server.sh first and fill in the settings." >&2
    exit 1
fi

"$PHP" -r 'exit(version_compare(PHP_VERSION, "8.3.0", ">=") ? 0 : 1);' \
    || { echo "PHP 8.3+ needed, $("$PHP" -r 'echo PHP_VERSION;') found. Set PHP_BIN." >&2; exit 1; }

rm -rf "$RELEASE"
mkdir -p "$RELEASE"
tar -xzf "$ARCHIVE" -C "$RELEASE"
chmod 755 "$RELEASE"
rm -f "$ARCHIVE"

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

echo "Live: release $RELEASE_ID"
