#!/usr/bin/env bash
# One-time server setup, run over SSH on Hostinger:
#   bash setup-server.sh <app_dir> <web_root>
# e.g. bash setup-server.sh ~/domains/example.com/app ~/domains/example.com/public_html
#
# Creates the release layout, the shared storage folders and a production .env with a fresh
# APP_KEY, then replaces the web root with a link to the live release's public/ folder.
# The old web root is kept as <web_root>.before-gigi, never deleted.
set -euo pipefail

APP_DIR=${1:?app dir, outside public_html}
WEB_ROOT=${2:?web root, e.g. ~/domains/example.com/public_html}
TEMPLATE="$(dirname "$0")/env.production.example"

case "$(realpath -m "$APP_DIR")/" in
    "$(realpath -m "$WEB_ROOT")"/*) echo "The app dir must not be inside the web root." >&2; exit 1 ;;
esac

mkdir -p "$APP_DIR/releases" "$APP_DIR/shared"
for dir in app/private framework/cache/data framework/sessions framework/views logs; do
    mkdir -p "$APP_DIR/shared/storage/$dir"
done
chmod -R u+rwX,go-w "$APP_DIR/shared/storage"

if [ ! -f "$APP_DIR/shared/.env" ]; then
    sed "s|^APP_KEY=.*|APP_KEY=base64:$(openssl rand -base64 32)|" "$TEMPLATE" > "$APP_DIR/shared/.env"
    chmod 600 "$APP_DIR/shared/.env"
    echo "Created $APP_DIR/shared/.env; fill in the CHANGE values (APP_URL, database, mail)."
else
    echo "Kept the existing $APP_DIR/shared/.env."
fi

if [ -L "$WEB_ROOT" ]; then
    echo "Web root is already a link: $(readlink "$WEB_ROOT")"
else
    if [ -e "$WEB_ROOT" ]; then
        mv "$WEB_ROOT" "$WEB_ROOT.before-gigi"
        echo "Moved the old web root to $WEB_ROOT.before-gigi"
    fi
    ln -s "$APP_DIR/current/public" "$WEB_ROOT"
    echo "Web root now links to $APP_DIR/current/public (live after the first deploy)."
fi

echo "Cron (hPanel > Advanced > Cron Jobs, every minute):"
echo "  cd $APP_DIR/current && php artisan schedule:run >> /dev/null 2>&1"
