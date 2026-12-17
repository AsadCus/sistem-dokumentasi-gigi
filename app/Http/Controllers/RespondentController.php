<?php

namespace App\Http\Controllers;

use App\Enums\Gender;
use App\Http\Requests\RespondentRequest;
use App\Http\Resources\RespondentResource;
use App\Models\Examination;
use App\Models\ExaminationFolder;
use App\Models\Location;
use App\Models\Respondent;
use App\Support\TableQuery;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class RespondentController extends Controller
{
    private const SORTABLE = ['code', 'name', 'birth_date', 'location', 'examinations_count', 'last_examined_at'];

    public function index(Request $request): Response
    {
        $table = TableQuery::fromRequest($request, self::SORTABLE, 'code', 'desc');
        $filters = $request->validate([
            'location' => ['nullable', 'integer'],
            'gender' => ['nullable', Rule::enum(Gender::class)],
        ]);

        $respondents = Respondent::query()
            ->visibleTo($request->user())
            ->with(['location:id,name', 'creator:id,name'])
            ->withCount('examinations')
            ->withMax('examinations as last_examined_at', 'examined_at')
            ->when($table->search, fn ($query, $search) => $query->where(fn ($query) => $query
                ->where('name', 'like', "%{$search}%")
                ->orWhere('code', 'like', "%{$search}%")))
            ->when($filters['location'] ?? null, fn ($query, $location) => $query->where('location_id', $location))
            ->when($filters['gender'] ?? null, fn ($query, $gender) => $query->where('gender', $gender))
            ->when(
                $table->sort === 'location',
                fn ($query) => $query->orderBy(
                    Location::select('name')->whereColumn('locations.id', 'respondents.location_id'),
                    $table->direction,
                ),
                fn ($query) => $query->orderBy($table->sort === 'code' ? 'id' : $table->sort, $table->direction),
            )
            ->orderBy('id', $table->direction)
            ->paginate($table->perPage)
            ->withQueryString()
            ->through(fn (Respondent $respondent) => [
                ...$this->respondentData($respondent),
                'examinations_count' => $respondent->examinations_count,
                'last_examined_at' => $respondent->last_examined_at,
            ]);

        return Inertia::render('respondents/index', [
            'respondents' => $respondents,
            'filters' => [
                ...$table->toArray(),
                'location' => isset($filters['location']) ? (int) $filters['location'] : null,
                'gender' => $filters['gender'] ?? null,
            ],
            'locations' => Location::orderBy('name')->get(['id', 'name']),
        ]);
    }

    /**
     * Respondents for the searchable select in the examination form, with the dates they
     * were already examined so the form can warn about a same-day duplicate.
     */
    public function options(Request $request): JsonResponse
    {
        $search = trim(mb_substr((string) $request->query('search', ''), 0, 100));

        $respondents = Respondent::query()
            ->visibleTo($request->user())
            ->with(['location:id,name', 'examinations:id,respondent_id,examined_at'])
            ->when($search !== '', fn ($query) => $query->where(fn ($query) => $query
                ->where('name', 'like', "%{$search}%")
                ->orWhere('code', 'like', "%{$search}%")))
            ->orderBy('name')
            ->limit(20)
            ->get()
            ->map(fn (Respondent $respondent) => [
                ...$this->respondentData($respondent),
                'examination_dates' => $respondent->examinations->map->examined_at->map->toDateString()->unique()->values(),
            ]);

        return response()->json($respondents);
    }

    public function create(): Response
    {
        return Inertia::render('respondents/create');
    }

    public function store(RespondentRequest $request): RedirectResponse
    {
        $respondent = Respondent::create([
            ...$request->respondentData(),
            'created_by' => $request->user()->id,
        ]);

        return to_route('respondents.show', $respondent)
            ->with('success', "Responden {$respondent->fresh()->code} ditambahkan.");
    }

    public function show(Respondent $respondent): Response
    {
        Gate::authorize('view', $respondent);

        $respondent->load(['location:id,name', 'creator:id,name']);

        $examinations = $respondent->examinations()
            ->withCount(['photos', 'folders'])
            ->with('topFolders')
            ->orderByDesc('examined_at')
            ->orderByDesc('id')
            ->get()
            ->map(fn (Examination $examination) => [
                'id' => $examination->id,
                'examined_at' => $examination->examined_at->toDateString(),
                'age' => $respondent->ageOn($examination->examined_at),
                'php' => $this->phpDataPoints($examination),
                'folders_count' => $examination->folders_count,
                'photos_count' => $examination->photos_count,
                'notes' => $examination->notes,
            ]);

        return Inertia::render('respondents/show', [
            'respondent' => $this->respondentData($respondent),
            'examinations' => $examinations,
        ]);
    }

    public function edit(Respondent $respondent): Response
    {
        Gate::authorize('update', $respondent);

        $respondent->load(['location:id,name', 'creator:id,name']);

        return Inertia::render('respondents/edit', [
            'respondent' => $this->respondentData($respondent),
        ]);
    }

    public function update(RespondentRequest $request, Respondent $respondent): RedirectResponse
    {
        Gate::authorize('update', $respondent);

        $respondent->update($request->respondentData());

        return to_route('respondents.show', $respondent)->with('success', 'Data responden diperbarui.');
    }

    public function destroy(Respondent $respondent): RedirectResponse
    {
        Gate::authorize('delete', $respondent);

        $respondent->delete();

        return to_route('respondents.index')->with('success', "Responden {$respondent->code} dihapus.");
    }

    /**
     * @return array<string, mixed>
     */
    private function respondentData(Respondent $respondent): array
    {
        return RespondentResource::make($respondent)->resolve();
    }

    /**
     * One entry per first-level folder, or the examination's own score when it has no folders.
     *
     * @return list<array{label: ?string, score: ?string, category: ?string}>
     */
    private function phpDataPoints(Examination $examination): array
    {
        if ($examination->topFolders->isNotEmpty()) {
            return $examination->topFolders->map(fn (ExaminationFolder $folder) => [
                'label' => $folder->name,
                'score' => $folder->php_score,
                'category' => $folder->php_category?->label(),
            ])->all();
        }

        return [[
            'label' => null,
            'score' => $examination->php_score,
            'category' => $examination->php_category?->label(),
        ]];
    }
}
