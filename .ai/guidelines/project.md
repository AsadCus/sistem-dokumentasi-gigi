# Sistem Dokumentasi Gigi: project rules

Read `docs/SPEC.md` before changing behavior. It is the source of truth for scope and data rules; update it when scope changes.

## Domain rules (do not break)

- Hierarchy: Location > Respondent > Examination > Folder (optional, max 3 levels) > Photo. Photos may also sit directly on an examination.
- PHP Index lives on the examination when it has no folders, otherwise on each first-level folder only. Categories are always derived from the score by `App\Enums\PhpCategory::fromScore()`, never entered.
- Respondent age is never stored or entered; derive it from `birth_date` and the examination date.
- Respondent codes (`R-001`) come from the id, in one sequence across locations.
- Deleting a folder moves its contents up one level (`ExaminationFolder::deleteKeepingContents()`).

## Access and ownership

- Roles: `App\Enums\Role` (`admin`, `peneliti`). Admins see everything and manage team members; researchers see only respondents they recorded (`respondents.created_by`) and the examinations of those respondents.
- Every query for respondents or examinations in a controller must go through `->visibleTo($request->user())`, and every single-record action must call `Gate::authorize()` with the model's policy. Never trust `created_by` from the request; set it from the authenticated user.
- Locations are shared master data for all users.
- Patient photos are private: store them on the private `local` disk and serve them through an authenticated, authorized controller. Never put them on the `public` disk or behind a `/storage` URL.

## Backend conventions

- Controllers stay thin. Validation goes in a FormRequest (with Indonesian `attributes()`), authorization in a Policy, and multi-step writes (anything touching several tables, files, or a transaction) in a single-purpose class under `app/Actions`. Do not create large "service" classes that collect unrelated methods.
- Server-side tables use `App\Support\TableQuery` (allow-listed sort columns, capped page size). Never pass request input to `orderBy` or `where` column names directly.
- Models that hold research data use the `App\Models\Concerns\RecordsActivity` trait so every change is audited.
- Prefer new migrations over editing ones that may have run in production.
- User-facing text, flash messages and validation messages are in Bahasa Indonesia (`lang/id`).

## Frontend conventions

- Phones come first: the app is used mostly on phones. Design and check every page at 390 px wide before desktop: no horizontal overflow (give flex/grid children `min-w-0`, and truncating text inside buttons `min-w-0`), tap targets of at least 40 px, and nothing hidden behind the bottom navigation (`MobileBottomNav`; fixed or sticky bars sit at `bottom-[calc(4rem+env(safe-area-inset-bottom))] md:bottom-0`).
- Lists on phones use `DataTable`'s `mobileCard` and its "Filter" sheet instead of a table.
- Colour: the only accent is `primary` (clinical blue). Do not hardcode hex colours in components; use the theme tokens. Show PHP categories with `CategoryBadge`/`CategoryDot` from `@/components/php-category`.
- Lists and pages without data use `EmptyState` from `@/components/empty-state` (pass it to `DataTable` as `emptyState`): say what will appear and offer the first step.
- On phones the top bar does not repeat the page title: pages render their own heading, and nested pages get a back link from their breadcrumbs.
- Do not add a service worker or any offline cache: patient photos must never be stored on the device.

- Routes come from Wayfinder (`@/routes/...`, `@/actions/...`); never hardcode URLs. Import route modules under an alias when the name could clash with a prop, e.g. `import respondentRoutes from '@/routes/respondents'`.
- Every form field uses `FormField` from `@/components/form-field` (see the `form-development` skill).
- Server-side lists use `DataTable` from `@/components/data-table`; keep table state in the URL.
- Dates arrive as `Y-m-d` strings; display them with `formatDate()` from `@/lib/format` (dd/mm/yyyy).

## Checks before committing

`vendor/bin/pint --dirty`, `npm run format`, `npm run lint`, `npm run types`, `npm run test`, `php artisan test --compact`.
