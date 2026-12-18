#!/usr/bin/env bash
# Cron entry for Laravel's scheduler, run every minute as:
#   /bin/bash /home/<user>/apps/<name>/current/deploy/schedule.sh
# Hostinger's cron escapes shell syntax (&&, >, quotes) in the command and adds its own output
# redirection, so the command itself must be a plain path; everything else happens here.
set -euo pipefail

cd "$(dirname "$0")/.."
exec bash deploy/php artisan schedule:run --no-interaction
