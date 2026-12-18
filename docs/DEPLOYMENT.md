# Deployment (Hostinger shared hosting)

Every push to `main` runs the tests (SQLite and MariaDB). When they pass, GitHub Actions builds a release and uploads it to Hostinger over SSH, migrates the database and switches the site to it in one step. The server never needs Node or Composer, and only the app's `public/` folder can be reached from the web.

```
~/domains/<domain>/
├── public_html  ->  app/current/public      the web root is only a link
└── app/                                     outside the web root: .env, code and photos are never served
    ├── current  ->  releases/<newest>
    ├── releases/<id>/                       the newest 3 are kept, for rollback
    └── shared/
        ├── .env                             production settings (never in Git)
        └── storage/                         photos (app/private/photos), logs, cache
```

For a subdomain such as `gigi.example.com`, Hostinger's web root is `~/domains/example.com/public_html/gigi`; use that as the web root and a folder like `~/domains/example.com/gigi-app` as the app folder.

## Deploying on the server itself (no GitHub secrets)

When the server is managed through the Hostinger API (the Hostinger connector runs commands on the account) or over SSH, a release can be built on the server instead of in CI:

```bash
bash ~/apps/gigi/repo/deploy/deploy-on-server.sh ~/apps/gigi
```

`deploy-on-server.sh` fetches `origin/main` into `~/apps/gigi/repo`, builds and activates it with the server's `php`, which follows the version chosen in hPanel (8.4 now; the app needs 8.3+). Set `BUILD_PHP_DIR` or `PHP_BIN` only if the account's PHP is older. It builds under the app folder rather than `/tmp` (mounted noexec on Hostinger) and runs Tailwind single-threaded (the account's process limit stops its thread pool). Run it in the background and read `~/apps/gigi/deploy.log`: a build takes a few minutes.

Notes from the first deploy on Hostinger:

- Put the app folder in the home folder (`~/apps/<name>`), not in `~/domains/<domain>/`, which Hostinger marks `DO_NOT_UPLOAD_HERE`.
- A subdomain's folder can be a symlink to `current/public`; Hostinger serves it.
- After changing PHP in hPanel, SSH and cron sessions can keep the old `php` for a while (CageFS). Deploys and the scheduler therefore run PHP through `deploy/php`, which falls back to the alt-php binary of the version selected in hPanel. The cron entry is `/bin/bash /home/<user>/apps/gigi/current/deploy/schedule.sh`: Hostinger's cron escapes shell syntax (`&&`, `>`) in the command and redirects its output itself, so the command must be a plain path.
- Subdomains use the main domain's PHP version; it cannot be set per subdomain. Changing the version in hPanel resets extensions and php.ini options to defaults, so set them again in the same step.
- Hostinger's CDN is on by default. Pages are sent with `Cache-Control: private` (photos too), so the CDN does not store them.

## One-time setup

### 1. hPanel

1. **Website:** add the domain (or subdomain) to the hosting plan, and turn on SSL (Security > SSL) and "Force HTTPS".
2. **PHP:** Advanced > PHP Configuration: PHP **8.4** (8.3 at least), with these extensions on (Hostinger has them on by default): `gd`, `exif`, `fileinfo`, `mbstring`, `openssl`, `pdo_mysql`, `zip`, `xmlreader` and `dom`.
3. **Database:** Databases > Management: create a database and user, and keep the generated password for step 3. The app connects to `127.0.0.1`, never the `srvNNNN.hstgr.io` host.
4. **Email (for "Lupa password"):** Emails: create a mailbox such as `noreply@<domain>`.
5. **SSH:** Advanced > SSH Access: enable SSH and note the IP, port (65002) and username (`u123456789`).

### 2. A deploy key

On your own computer:

```bash
ssh-keygen -t ed25519 -C "deploy sistem-dokumentasi-gigi" -f ~/.ssh/gigi_deploy -N ""
```

Add the contents of `~/.ssh/gigi_deploy.pub` in hPanel > SSH Access > SSH keys. Then record the server's host key (used to make sure GitHub talks to the real server):

```bash
ssh-keyscan -p 65002 <SSH IP>
```

### 3. Prepare the server

Log in with `ssh -p 65002 u123456789@<SSH IP>` and run, with your domain filled in:

```bash
mkdir -p ~/gigi-setup && cd ~/gigi-setup
curl -fsSLO https://raw.githubusercontent.com/AsadCus/sistem-dokumentasi-gigi/main/deploy/setup-server.sh
curl -fsSLO https://raw.githubusercontent.com/AsadCus/sistem-dokumentasi-gigi/main/deploy/env.production.example
bash setup-server.sh ~/domains/<domain>/app ~/domains/<domain>/public_html
php -v
```

The script creates the folders, moves the old `public_html` aside to `public_html.before-gigi` (nothing is deleted), links the web root to the app, and writes `app/shared/.env` with a fresh `APP_KEY`. Fill in the values marked `CHANGE` (APP_URL, database, mail):

```bash
nano ~/domains/<domain>/app/shared/.env
```

If `php -v` shows anything older than 8.3, find the right binary (`ls /opt/alt/php8*/usr/bin/php`) and set it as the `PHP_BIN` variable in the next step.

### 4. GitHub

In the repository, Settings > Secrets and variables > Actions:

| Secret | Value |
| --- | --- |
| `SSH_HOST` | the SSH IP |
| `SSH_PORT` | `65002` |
| `SSH_USER` | `u123456789` |
| `SSH_PRIVATE_KEY` | contents of `~/.ssh/gigi_deploy` (the private key) |
| `SSH_KNOWN_HOSTS` | output of the `ssh-keyscan` command |
| `DEPLOY_PATH` | `/home/u123456789/apps/<name>` (absolute, outside `domains/`) |

| Variable | Value |
| --- | --- |
| `DEPLOY_ENABLED` | `true` (deploys stay off until this is set) |
| `PHP_BIN` | only if `php` over SSH is older than 8.3; on Hostinger `php` follows the version chosen in hPanel, so leave it unset |

Then Actions > deploy > Run workflow. The first run creates the tables.

### 5. First admin and the scheduler

Over SSH:

```bash
cd ~/domains/<domain>/app/current
php artisan users:create-admin
```

It asks for name, email and password; that account then adds the researchers under Pengaturan > Anggota tim. (The demo seeder refuses to run in production.)

hPanel > Advanced > Cron Jobs, every minute (it removes photo uploads that were never saved, once a day):

```
/bin/bash /home/u123456789/apps/<name>/current/deploy/schedule.sh
```

### 6. Check

- Open the site, log in, input an examination with a photo, open it, download it, export Excel.
- `https://<domain>/.env` and `https://<domain>/storage/logs/laravel.log` must not load (the app folder is outside the web root).
- "Lupa password" on the login page sends an email.

## Everyday

- **Deploy:** push to `main`. If the tests fail, nothing is deployed. A deploy can also be started by hand (Actions > deploy > Run workflow).
- **Logs:** `app/shared/storage/logs/laravel-YYYY-MM-DD.log` (14 days kept).
- **Rollback:** if a release misbehaves, over SSH:

  ```bash
  curl -fsSL https://raw.githubusercontent.com/AsadCus/sistem-dokumentasi-gigi/main/deploy/rollback.sh | bash -s -- ~/domains/<domain>/app
  ```

  This points the site back to the previous release. Database migrations are not undone, so it is safe only when the newer release did not change the database in a way the older code cannot read (adding a column or table is fine; renaming or dropping is not). Push a fix to roll forward instead when in doubt.
- **Safety:** in production `migrate:fresh`, `migrate:reset` and `db:wipe` refuse to run.

## Backups and hand-over

Research data lives in two places, and a backup needs both:

1. **Database:** hPanel > Databases > phpMyAdmin > Export, or over SSH: `mysqldump -h 127.0.0.1 -u <user> -p <database> > gigi-$(date +%F).sql`.
2. **Photos:** `app/shared/storage/app/private/photos/` (originals and thumbnails; markings are in the database). Over SSH: `tar -czf gigi-photos-$(date +%F).tar.gz -C ~/domains/<domain>/app/shared/storage/app/private photos`.

Hostinger's own backups (hPanel > Files > Backups) cover both, but download a copy before ending the contract. The Excel export (Storage Data > Excel) is the readable copy for the researchers; it is not a full backup (no photos).

## Troubleshooting

| Symptom | Look at |
| --- | --- |
| Deploy fails at "Upload and activate" with `Permission denied (publickey)` | the public key in hPanel > SSH Access, and `SSH_PRIVATE_KEY` (whole file, including the BEGIN/END lines) |
| `Host key verification failed` | `SSH_KNOWN_HOSTS` (rerun `ssh-keyscan -p 65002 <IP>`) |
| `Missing .../shared/.env` | step 3 was not run, or `DEPLOY_PATH` points elsewhere |
| `PHP 8.3+ needed` | raise PHP in hPanel, or set `PHP_BIN` (step 3) |
| 500 error on the site | the newest log in `app/shared/storage/logs/` |
| Pages without styling, or mixed-content warnings | `APP_URL` must be the `https://` address |
