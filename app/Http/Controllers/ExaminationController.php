<?php

namespace App\Http\Controllers;

use App\Actions\CreateExamination;
use App\Http\Requests\StoreExaminationRequest;
use App\Http\Resources\RespondentResource;
use App\Models\Examination;
use App\Models\ExaminationFolder;
use App\Models\ExaminationPhoto;
use App\Models\Respondent;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ExaminationController extends Controller
{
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

        return to_route('examinations.show', $examination)->with('success', 'Dokumentasi pemeriksaan berhasil disimpan.');
    }

    public function show(Examination $examination): Response
    {
        Gate::authorize('view', $examination);

        $examination->load([
            'respondent.location:id,name',
            'creator:id,name',
            'folders' => fn ($folders) => $folders->orderBy('sort_order'),
            'photos' => fn ($photos) => $photos->orderBy('sort_order'),
        ]);

        $photosByFolder = $examination->photos->groupBy(fn (ExaminationPhoto $photo) => $photo->folder_id ?? 'root');
        $foldersByParent = $examination->folders->groupBy(fn (ExaminationFolder $folder) => $folder->parent_id ?? 'root');

        return Inertia::render('examinations/show', [
            'examination' => [
                'id' => $examination->id,
                'examined_at' => $examination->examined_at->toDateString(),
                'age' => $examination->respondentAge(),
                'php_score' => $examination->php_score,
                'php_category' => $examination->php_category?->label(),
                'notes' => $examination->notes,
                'created_by' => $examination->creator?->name,
                'photos_count' => $examination->photos->count(),
                'folders_count' => $examination->folders->count(),
            ],
            'respondent' => RespondentResource::make($examination->respondent)->resolve(),
            'folders' => $this->folderTree($foldersByParent, $photosByFolder, 'root'),
            'photos' => $this->photoData($photosByFolder->get('root', collect())),
        ]);
    }

    /**
     * @param  Collection<int|string, Collection<int, ExaminationFolder>>  $foldersByParent
     * @param  Collection<int|string, Collection<int, ExaminationPhoto>>  $photosByFolder
     * @return list<array<string, mixed>>
     */
    private function folderTree(Collection $foldersByParent, Collection $photosByFolder, int|string $parent): array
    {
        return $foldersByParent->get($parent, collect())->map(fn (ExaminationFolder $folder) => [
            'id' => $folder->id,
            'name' => $folder->name,
            'depth' => $folder->depth,
            'php_score' => $folder->php_score,
            'php_category' => $folder->php_category?->label(),
            'photos' => $this->photoData($photosByFolder->get($folder->id, collect())),
            'children' => $this->folderTree($foldersByParent, $photosByFolder, $folder->id),
        ])->values()->all();
    }

    /**
     * @param  Collection<int, ExaminationPhoto>  $photos
     * @return list<array<string, mixed>>
     */
    private function photoData(Collection $photos): array
    {
        return $photos->map(fn (ExaminationPhoto $photo) => [
            'id' => $photo->id,
            'notes' => $photo->notes,
            'original_name' => $photo->original_name,
            'width' => $photo->width,
            'height' => $photo->height,
            'url' => route('photos.show', $photo),
            'thumb_url' => route('photos.show', [$photo, 'thumb']),
        ])->values()->all();
    }
}
