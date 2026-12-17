# Sistem Dokumentasi Gigi

Web app for a small research team to store respondents and dental (plaque) photos from examinations, organize them in folders, and analyze PHP Index scores by location and over time.

See [docs/SPEC.md](docs/SPEC.md) for scope, the data model and its rules.

## Stack

- Laravel 12, Inertia 2, React 19, TypeScript, Tailwind CSS 4, shadcn/ui (from the Laravel React starter kit)
- MySQL in production, SQLite locally and in tests
- Target hosting: Hostinger Premium (shared hosting)

## Local setup

Requirements: PHP 8.2+, Composer, Node 20+.

```bash
composer install
npm install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite
php artisan migrate --seed
composer run dev
```

The seeder creates `test@example.com` (password `password`) and sample locations, respondents, examinations, folders and photo rows. The sample photo rows point at files that do not exist yet.

## Tests

```bash
npm run build
php artisan test
```

## Status

Done:

- Project setup and the data model (migrations, models, factories, tests)
- Authentication without public registration; team members are added under Pengaturan > Anggota tim
- Master data: Lokasi (datatable, add/edit dialog, in-use locations cannot be deleted) and Responden (datatable with search, filters, sorting and pagination; shared respondent form with a creatable location select; detail page with examination history)
- Indonesian UI and validation messages

Next: the examination input form and photo upload. Progress is tracked in the project's Google Drive tracker.
