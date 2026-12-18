<?php

namespace App\Http\Controllers;

use App\Enums\PhpCategory;
use App\Models\Examination;
use App\Models\ExaminationPhoto;
use App\Models\Location;
use App\Models\Respondent;
use App\Support\PhpDataPoints;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Beranda: a summary of the data the user may see (an admin sees everything).
 */
class DashboardController extends Controller
{
    private const RECENT_EXAMINATIONS = 5;

    public function __invoke(Request $request): Response
    {
        $user = $request->user();
        $visibleExaminations = Examination::query()->visibleTo($user);

        $points = PhpDataPoints::for($user);
        $average = (clone $points)->avg('score');
        $countsByCategory = (clone $points)->select('php_points.category')->selectRaw('count(*) as total')->groupBy('php_points.category')->pluck('total', 'category');

        return Inertia::render('dashboard', [
            'stats' => [
                'respondents' => Respondent::query()->visibleTo($user)->count(),
                'examinations' => (clone $visibleExaminations)->count(),
                'examinations_this_month' => (clone $visibleExaminations)->whereBetween('examined_at', [now()->startOfMonth(), now()->endOfMonth()])->count(),
                'photos' => ExaminationPhoto::query()->whereIn('examination_id', (clone $visibleExaminations)->select('examinations.id'))->count(),
                'locations' => Location::query()->whereHas('respondents', fn ($respondents) => $respondents->visibleTo($user))->count(),
            ],
            'php' => [
                'average' => $average !== null ? round((float) $average, 2) : null,
                'average_category' => PhpCategory::fromScore($average)?->label(),
                'data_points' => (int) $countsByCategory->sum(),
                'categories' => collect(PhpCategory::cases())->map(fn (PhpCategory $category) => [
                    'value' => $category->value,
                    'label' => $category->label(),
                    'count' => (int) ($countsByCategory[$category->value] ?? 0),
                ]),
            ],
            'recent' => (clone $visibleExaminations)
                ->with(['respondent:id,code,name,location_id', 'respondent.location:id,name', 'topFolders'])
                ->withCount('photos')
                ->addSelect(['cover_photo_id' => ExaminationPhoto::select('id')
                    ->whereColumn('examination_photos.examination_id', 'examinations.id')
                    ->orderBy('sort_order')
                    ->orderBy('id')
                    ->limit(1)])
                ->latest('created_at')
                ->latest('id')
                ->limit(self::RECENT_EXAMINATIONS)
                ->get()
                ->map(fn (Examination $examination) => [
                    'id' => $examination->id,
                    'examined_at' => $examination->examined_at->toDateString(),
                    'respondent' => ['code' => $examination->respondent->code, 'name' => $examination->respondent->name],
                    'location' => $examination->respondent->location->name,
                    'php' => $examination->phpDataPoints(),
                    'photos_count' => $examination->photos_count,
                    'cover_url' => $examination->cover_photo_id ? route('photos.show', [$examination->cover_photo_id, 'thumb']) : null,
                ]),
        ]);
    }
}
