# Sistem Dokumentasi Gigi: Specification

A web app for a small research team to store respondents and dental (plaque) photos from examinations. PHP Index scores are calculated outside the system and entered by hand; the app stores, organizes, searches, analyzes and exports the data.

The client-facing version of this spec (Bahasa Indonesia) lives in the project's Google Drive folder, together with the progress tracker. Keep the two in sync when scope changes.

## Overview

- **Users:** a small research team. No public registration; admins add new accounts.
- **Roles:** `admin` sees all data and manages team members; `peneliti` (researcher) records respondents and examinations and sees only the respondents they recorded, with those respondents' examinations. Locations are shared by everyone.
- **Audit trail:** every create, change and delete of research data and user accounts is logged with the user who made it (spatie/laravel-activitylog).
- **Stack:** Laravel, Inertia, React, TypeScript, Tailwind, shadcn/ui, MySQL (SQLite locally and in tests).
- **Hosting:** Hostinger Premium (shared hosting, not a VPS). Deployment is planned after development.
- **Locale:** UI in Bahasa Indonesia, dates as dd/mm/yyyy, timezone Asia/Makassar (WITA).
- **Design:** the client mockups are rough references only; the final UI/UX is designed separately.
- **Phones first:** the system is used mostly on phones, at any time. Every page is designed for phones first: bottom navigation (Beranda, Storage, Input, Responden, Lainnya), card lists with a Filter sheet instead of tables, and installable to the home screen (web app manifest). There is deliberately no offline mode, so patient photos are never cached on the device.

## Look and feel

- One accent colour, a calm clinical blue (`--primary`: #1b64be in light mode, #6aabf1 with dark text in dark mode, both above 5.8:1 contrast), used for primary buttons, the active navigation item, the Input button, focus rings and the logo. Everything else stays neutral.
- PHP categories carry a small colour dot from the same blue ramp as the Analisis charts (`--php-ramp-1..4`, Sangat Baik to Buruk), always next to the label (`CategoryBadge`, `CategoryDot`).
- The font (Instrument Sans) is bundled with the app, so pages make no requests to outside font services.
- Empty lists and pages explain what will appear there and offer the first step (`EmptyState`); "no results" is shown instead when a search or filter is active.
- On phones the page carries its own title; the top bar shows the app name on top-level pages and a back link (named after the parent page) on the others.

## Data model

```
Location (master)
└── Respondent (master): always examined at its own location
    └── Examination: one check-up of one respondent on one date
        ├── Folder (optional, nested up to 3 levels)
        │   └── Photo (with notes)
        └── Photo (with notes), directly on the examination
```

| Table | Main columns |
|---|---|
| `locations` | name (unique), address |
| `users` | name, email, password, role (`admin`/`peneliti`) |
| `respondents` | code (auto, `R-001`), name, gender (`L`/`P`), birth_date, location_id, notes, created_by (owner), soft deletes |
| `examinations` | respondent_id, examined_at, php_score, php_category, notes, created_by, soft deletes |
| `examination_folders` | examination_id, parent_id, depth (1 to 3), name, php_score, php_category, sort_order |
| `examination_photos` | examination_id, folder_id, path, thumb_path, original_name, mime, size, width, height, notes, sort_order |

### Rules

1. **PHP Index:** an examination is treated like a folder.
   - With no folders, the PHP Index is entered on the examination.
   - With folders, the PHP Index is entered on each first-level folder. Deeper folders have no PHP Index. The examination-level score is hidden while folders exist.
   - The PHP Index is optional on save and can be filled in later.
2. **PHP category** is derived from the score: Sangat Baik (0), Baik (0.1 to 1.7), Sedang (1.8 to 3.4), Buruk (3.5 to 5). The ranges may be adjusted to the study's reference.
3. **Photos** may sit directly on an examination even when it has folders.
4. **Folders** nest up to 3 levels. Suggested names: `pre`, `post` (free text).
5. **Deleting a folder** moves its contents (subfolders and photos) up one level, after confirmation. Deleting a first-level folder drops its PHP Index.
6. **Respondents:** required fields are name, gender, birth date and location; notes are optional. Age is never entered: it is calculated from the birth date and the examination date and shown read-only.
7. **Respondent codes** (`R-001`, `R-002`, ...) are one sequence across all locations.
8. **Same-day examinations** of the same respondent are allowed, with a possible-duplicate warning.
9. **Analysis data points:** taken per examination. An examination without folders gives one PHP data point; one with folders gives one per first-level folder. Data is not grouped by folder name.

## Pages

1. **Login** and forgot password. No register page.
2. **Beranda:** greeting with an Input pemeriksaan button; totals of the user's own data (respondents, examinations and how many this month, photos, locations that have respondents), each linking to its list; average PHP Index with its category and how the PHP data points spread over the four categories; the five most recently recorded examinations. Admins see the totals for everyone. Until the first examination is saved, a three-step "Mulai dokumentasi pertama" card replaces the summaries.
3. **Input Pemeriksaan** (mobile-first):
   - Searchable respondent select; typing a new name creates a respondent. The respondent form (shared with the Responden page) is shown inline: empty for a new respondent, prefilled for an existing one.
   - Location select that works the same way and adds new names to the location master.
   - Date, PHP Index (optional), notes. Warns when the respondent already has an examination on that date.
   - Folders (up to 3 levels), photos from **Kamera** or **Galeri**, notes per photo, preview, reorder, remove, upload progress.
   - Success screen.
4. **Storage Data:** examinations datatable with table and gallery views (the choice is kept in the URL), a detail panel with the photos on wide screens (phones open the detail page), filters (name/code, date range, location, PHP category matching the examination or any first-level folder, and researcher for admins), sorting, bulk delete, photo lightbox. Deleting an examination is a soft delete: it disappears from the app, including its photos, but stays in the database. Exports to Excel (see Export).
5. **Examination detail/edit:** the detail page shows the folder tree and photos; "Ubah" opens the same form as Input pemeriksaan with everything filled in: date, notes, PHP Index, folders (add, rename, nest, reorder, delete with contents moved up) and photos (add, remove, move with "Pindah ke folder", reorder, notes, markings). Saving sends the complete new state and `UpdateExamination` applies it in one transaction; photos removed in the form are deleted with their files. The respondent stays the same (their details are edited on the respondent page).
6. **Responden:** datatable, shared form, detail page with examination history.
7. **Analisis:** four charts over the PHP data points the user may see, filtered by location, date range and (admins) researcher: average PHP per location (sorted, with a dashed overall-average line), category share per location (100% stacked bars in an ordered single-hue ramp), monthly average PHP (0 to 5 scale, every month between the first and last examination), and examinations per month. Every chart has hover details and a table view with the exact values.
8. **Master Lokasi:** CRUD with respondent counts; locations in use cannot be deleted.
9. **Pengaturan:** profile, password, appearance; team members (admin only, with a role per member). A member who still owns respondents cannot be deleted. On phones `/settings` is a list of these pages (plus Keluar), each opening on its own with a back link; on desktop they share a side menu.

## Photos and privacy

- Stored on a private disk and served only to signed-in users who may see the examination, through a controller. No public URLs.
- Compressed in the browser before upload (at most 2560 px and about 1.5 MB, as JPEG), then re-encoded on the server, which applies the orientation, strips all metadata (EXIF, including GPS) and creates a 480 px thumbnail.
- Upload flow: each photo is uploaded on its own as soon as it is picked (`POST /photo-uploads`) to a private temporary folder of the uploading user, and the form only sends the returned tokens. Saving creates the respondent, examination, folders and photos in one transaction; if it fails, nothing is saved and no photo files remain. Uploads that are never saved are deleted daily by `photos:prune-temporary` (needs the Laravel scheduler cron on the server).
- Accepted formats: JPG, PNG, WEBP. HEIC files that the browser cannot convert are rejected with a message asking for JPG.

## Photo markings

- Any photo can be marked with free-hand drawing, both in the examination form before saving and later from the photo viewer. Colours are one-tap presets (red, yellow, green, blue, black, white) with no meaning attached, plus three thicknesses, undo, redo and clear. One finger draws; two fingers zoom and pan.
- The original photo is never changed. Markings are stored as vector strokes on the photo (`examination_photos.annotations`, coordinates relative to the image) and drawn as an overlay, which the viewer can hide.
- Downloads ("Unduh") are always flattened: the server renders the photo with its markings into a JPEG.
- Only users who may change the examination can mark its photos.

## Export

The "Excel" button on Storage Data downloads an .xlsx file (`dokumentasi-gigi-YYYY-MM-DD.xlsx`) of the ticked examinations, or, when none are ticked, of every examination matching the current search and filters (the same query as the list, so a researcher only ever exports their own data). Three sheets:

- **Data PHP:** one row per PHP data point: an examination without folders, or each first-level folder. Columns: code, name, gender, birth date, location, examination date, age at the examination, folder ("-" for the examination itself), PHP Index (a number), category, photo count (a folder includes its subfolders), examination notes, and "Dicatat oleh" for admins. Unscored data points are included with an empty PHP Index.
- **Pemeriksaan:** one row per examination, with folder and photo counts and its PHP Index values as text.
- **Keterangan:** when and by whom it was exported, the filters or selection used, and how to read the sheets.

Dates are real Excel dates shown as dd/mm/yyyy. Each export is recorded in the activity log with its filters. The file is built in `storage/app/private/exports` and deleted once sent.

## Hosting

Hostinger shared hosting with MySQL (MariaDB), PHP 8.4, deployed from GitHub Actions over SSH after the tests pass; details in [DEPLOYMENT.md](DEPLOYMENT.md). The code runs outside the web root, photos stay in shared private storage across releases, and production refuses commands that would wipe the database. There is no public registration: the first admin is created on the server with `php artisan users:create-admin`.

## Out of scope for now

- Photo ZIP download and PDF reports.
- Drag-and-drop to move photos.
