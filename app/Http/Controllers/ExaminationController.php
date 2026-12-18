<?php

namespace App\Http\Controllers;

use App\Actions\CreateExamination;
use App\Actions\ExportExaminations;
use App\Actions\UpdateExamination;
use App\Enums\PhpCategory;
use App\Http\Requests\StoreExaminationRequest;
use App\Http\Requests\UpdateExaminationRequest;
use App\Http\Resources\ExaminationDetailResource;
use App\Http\Resources\RespondentResource;
use App\Models\Examination;
use App\Models\ExaminationFolder;
use App\Models\ExaminationPhoto;
use App\Models\Location;
use App\Models\Respondent;
use App\Models\User;
use App\Support\StorageDataQuery;
use App\Support\TableQuery;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class ExaminationController extends Controller
{
    private const SORTABLE = ['examined_at', 'respondent', 'location', 'photos_count'];

    /**
     * Storage Data: every examination the user may see, as a table or a gallery,
     * with an optional selected examination shown in a side panel.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();
        $table = TableQuery::fromRequest($request, self::SORTABLE, 'examined_at', 'desc');
        $filters = $request->validate([
            ...self::filterRules(),
            'view' => ['nullable', Rule::in(['table', 'gallery'])],
            'selected' => ['nullable', 'integer'],
        ]);

        return Inertia::render('examinations/index', [
            'examinations' => fn () => $this->paginate($user, $table, $filters),
            'filters' => [
                ...$table->toArray(),
                'location' => isset($filters['location']) ? (int) $filters['location'] : null,
                'category' => $filters['category'] ?? null,
                'from' => $filters['from'] ?? null,
                'to' => $filters['to'] ?? null,
                'researcher' => $user->isAdmin() && isset($filters['researcher']) ? (int) $filters['researcher'] : null,
                'view' => $filters['view'] ?? 'table',
                'selected' => isset($filters['selected']) ? (int) $filters['selected'] : null,
            ],
            'locations' => fn () => Location::orderBy('name')->get(['id', 'name']),
            'researchers' => fn () => $user->isAdmin() ? User::orderBy('name')->get(['id', 'name']) : [],
            'categories' => fn () => collect(PhpCategory::cases())->map(fn (PhpCategory $category) => ['value' => $category->value, 'label' => $category->label()]),
            'selected' => fn () => $this->selected($user, $filters['selected'] ?? null),
        ]);
    }

    public function create(Request $request): Response
    {
        $respondent = null;

        if ($request->filled('respondent')) {
            $respondent = Respondent::query()
                ->visibleTo($request->user())
                ->with(['location:id,name', 'examinations:id,respondent_id,examined_at'])
                ->find($request->integer('respondent'));
        }

        return Inertia::render('examinations/create', [
            'respondent' => $respondent ? [
                ...RespondentResource::make($respondent)->resolve(),
                'examination_dates' => $respondent->examinations->map->examined_at->map->toDateString()->unique()->values(),
            ] : null,
            'folderNameSuggestions' => ExaminationFolder::SUGGESTED_NAMES,
            'maxFolderDepth' => ExaminationFolder::MAX_DEPTH,
        ]);
    }

    public function store(StoreExaminationRequest $request, CreateExamination $createExamination): RedirectResponse
    {
        $examination = $createExamination->handle($request->user(), $request->validated());

        return to_route('examinations.show', $examination)
            ->with('success', 'Dokumentasi pemeriksaan berhasil disimpan.')
            ->with('created', true);
    }

    public function show(Examination $examination): Response
    {
        Gate::authorize('view', $examination);

        return Inertia::render('examinations/show', ExaminationDetailResource::make(ExaminationDetailResource::loadRelations($examination))->resolve());
    }

    public function edit(Examination $examination): Response
    {
        Gate::authorize('update', $examination);

        $examination->load(['respondent.location:id,name', 'folders', 'photos']);

        return Inertia::render('examinations/edit', [
            'examination' => [
                'id' => $examination->id,
                'examined_at' => $examination->examined_at->toDateString(),
                'php_score' => $examination->php_score,
                'notes' => $examination->notes,
            ],
            'respondent' => RespondentResource::make($examination->respondent)->resolve(),
            // Flat lists in display order; the form rebuilds the tree from parent ids.
            'folders' => $examination->folders->sortBy([['depth', 'asc'], ['sort_order', 'asc']])->map(fn (ExaminationFolder $folder) => [
                'id' => $folder->id,
                'parent_id' => $folder->parent_id,
                'name' => $folder->name,
                'php_score' => $folder->php_score,
            ])->values(),
            'photos' => $examination->photos->sortBy('sort_order')->map(fn (ExaminationPhoto $photo) => [
                'folder_id' => $photo->folder_id,
                ...ExaminationDetailResource::photoData(collect([$photo]))[0],
            ])->values(),
            'folderNameSuggestions' => ExaminationFolder::SUGGESTED_NAMES,
            'maxFolderDepth' => ExaminationFolder::MAX_DEPTH,
        ]);
    }

    public function update(UpdateExaminationRequest $request, Examination $examination, UpdateExamination $updateExamination): RedirectResponse
    {
        Gate::authorize('update', $examination);

        $updateExamination->handle($request->user(), $examination, $request->validated());

        return to_route('examinations.show', $examination)->with('success', 'Perubahan pemeriksaan disimpan.');
    }

    /**
     * Soft-deletes the examination; its folders and photos stay so it can be restored.
     */
    public function destroy(Examination $examination): RedirectResponse
    {
        Gate::authorize('delete', $examination);

        $examination->delete();

        return to_route('examinations.index')->with('success', 'Pemeriksaan dihapus.');
    }

    public function destroyMany(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'ids' => ['required', 'array', 'max:100'],
            'ids.*' => ['integer', 'distinct'],
        ]);

        $examinations = Examination::query()->visibleTo($request->user())->whereKey($validated['ids'])->get();
        abort_if($examinations->count() !== count($validated['ids']), 403);
        $examinations->each(fn (Examination $examination) => Gate::authorize('delete', $examination));

        DB::transaction(fn () => $examinations->each->delete());

        return back()->with('success', "{$examinations->count()} pemeriksaan dihapus.");
    }

    /**
     * Downloads Storage Data as an Excel file: the ticked examinations when `ids` is given,
     * otherwise every examination matching the page's current search and filters.
     */
    public function export(Request $request, ExportExaminations $exportExaminations): BinaryFileResponse
    {
        $user = $request->user();
        $validated = $request->validate([
            ...self::filterRules(),
            'search' => ['nullable', 'string', 'max:100'],
            'ids' => ['nullable', 'array', 'max:500'],
            'ids.*' => ['integer', 'distinct'],
        ]);

        if (! empty($validated['ids'])) {
            $examinations = Examination::query()->visibleTo($user)->whereKey($validated['ids']);
            $description = [['Data', 'Pemeriksaan yang dipilih ('.count($validated['ids']).')']];
        } else {
            $search = trim((string) ($validated['search'] ?? '')) ?: null;
            $examinations = StorageDataQuery::for($user, $validated, $search);
            $description = $this->describeFilters($user, $validated, $search);
        }

        $path = $exportExaminations->handle($user, $examinations, $description);

        activity('export')
            ->causedBy($user)
            ->withProperties(['ids' => $validated['ids'] ?? null, 'filters' => collect($validated)->except('ids')->filter()->all()])
            ->log('Mengekspor Storage Data ke Excel');

        return response()
            ->download($path, 'dokumentasi-gigi-'.now()->format('Y-m-d').'.xlsx')
            ->deleteFileAfterSend();
    }

    /**
     * The Storage Data filters, shared by the page and its export.
     *
     * @return array<string, list<mixed>>
     */
    private static function filterRules(): array
    {
        return [
            'location' => ['nullable', 'integer'],
            'category' => ['nullable', Rule::enum(PhpCategory::class)],
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d'],
            'researcher' => ['nullable', 'integer'],
        ];
    }

    /**
     * The export's filters as readable lines for its "Keterangan" sheet.
     *
     * @param  array<string, mixed>  $filters
     * @return list<array{0: string, 1: string}>
     */
    private function describeFilters(User $user, array $filters, ?string $search): array
    {
        $date = fn (?string $value) => $value ? Carbon::parse($value)->format('d/m/Y') : null;

        return collect([
            'Pencarian' => $search,
            'Lokasi' => isset($filters['location']) ? Location::find($filters['location'])?->name : null,
            'Kategori' => isset($filters['category'])
                ? PhpCategory::from($filters['category'])->label().' (pemeriksaan dengan setidaknya satu data PHP Index berkategori ini; data lain dari pemeriksaan yang sama ikut tercantum)'
                : null,
            'Dari tanggal' => $date($filters['from'] ?? null),
            'Sampai tanggal' => $date($filters['to'] ?? null),
            'Peneliti' => $user->isAdmin() && isset($filters['researcher']) ? User::find($filters['researcher'])?->name : null,
        ])
            ->filter()
            ->map(fn (string $value, string $label) => [$label, $value])
            ->values()
            ->whenEmpty(fn ($lines) => $lines->push(['Filter', 'Tidak ada (semua data)']))
            ->all();
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    private function paginate(User $user, TableQuery $table, array $filters): LengthAwarePaginator
    {
        return StorageDataQuery::for($user, $filters, $table->search)
            ->select('examinations.*')
            ->with(['respondent:id,code,name,birth_date,location_id', 'respondent.location:id,name', 'topFolders', 'creator:id,name'])
            ->withCount(['photos', 'folders'])
            ->addSelect(['cover_photo_id' => ExaminationPhoto::select('id')
                ->whereColumn('examination_photos.examination_id', 'examinations.id')
                ->orderBy('sort_order')
                ->orderBy('id')
                ->limit(1)])
            ->tap(fn (Builder $query) => match ($table->sort) {
                'respondent' => $query->orderBy(Respondent::select('name')->whereColumn('respondents.id', 'examinations.respondent_id'), $table->direction),
                'location' => $query->orderBy(Location::select('locations.name')
                    ->join('respondents', 'respondents.location_id', '=', 'locations.id')
                    ->whereColumn('respondents.id', 'examinations.respondent_id'), $table->direction),
                default => $query->orderBy($table->sort, $table->direction),
            })
            ->orderBy('examinations.id', $table->direction)
            ->paginate($table->perPage)
            ->withQueryString()
            ->through(fn (Examination $examination) => [
                'id' => $examination->id,
                'examined_at' => $examination->examined_at->toDateString(),
                'age' => $examination->respondent->ageOn($examination->examined_at),
                'respondent' => [
                    'id' => $examination->respondent->id,
                    'code' => $examination->respondent->code,
                    'name' => $examination->respondent->name,
                ],
                'location' => $examination->respondent->location->name,
                'php' => $examination->phpDataPoints(),
                'folders_count' => $examination->folders_count,
                'photos_count' => $examination->photos_count,
                'cover_url' => $examination->cover_photo_id ? route('photos.show', [$examination->cover_photo_id, 'thumb']) : null,
                'created_by' => $examination->creator?->name,
            ]);
    }

    /**
     * @return array<string, mixed>|null
     */
    private function selected(User $user, ?int $id): ?array
    {
        if ($id === null) {
            return null;
        }

        $examination = Examination::query()->visibleTo($user)->find($id);

        return $examination ? ExaminationDetailResource::make(ExaminationDetailResource::loadRelations($examination))->resolve() : null;
    }
}
