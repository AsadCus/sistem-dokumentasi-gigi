<?php

namespace App\Http\Controllers;

use App\Enums\PhpCategory;
use App\Models\Location;
use App\Models\User;
use App\Support\PhpDataPoints;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Analisis: PHP Index per location, per category and over time, plus examinations per month,
 * for the data the user may see. One PHP data point is an examination without folders or a
 * first-level folder.
 */
class AnalysisController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $user = $request->user();
        $filters = $request->validate([
            'location' => ['nullable', 'integer'],
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d'],
            'researcher' => ['nullable', 'integer'],
        ]);

        $points = PhpDataPoints::for($user, $filters)->get();
        $examinationDates = PhpDataPoints::examinations($user, $filters)->pluck('examined_at');

        return Inertia::render('analysis', [
            'filters' => [
                'location' => isset($filters['location']) ? (int) $filters['location'] : null,
                'from' => $filters['from'] ?? null,
                'to' => $filters['to'] ?? null,
                'researcher' => $user->isAdmin() && isset($filters['researcher']) ? (int) $filters['researcher'] : null,
            ],
            'summary' => [
                'examinations' => $examinationDates->count(),
                'data_points' => $points->count(),
                'average' => $this->average($points),
                'average_category' => PhpCategory::fromScore($this->average($points))?->label(),
            ],
            'categories' => collect(PhpCategory::cases())->map(fn (PhpCategory $category) => ['value' => $category->value, 'label' => $category->label()]),
            'byLocation' => $this->byLocation($points),
            'byMonth' => $this->byMonth($points, $examinationDates),
            'locations' => Location::orderBy('name')->get(['id', 'name']),
            'researchers' => $user->isAdmin() ? User::orderBy('name')->get(['id', 'name']) : [],
        ]);
    }

    /**
     * @param  Collection<int, object>  $points
     */
    private function average(Collection $points): ?float
    {
        return $points->isEmpty() ? null : round((float) $points->avg('score'), 2);
    }

    /**
     * One row per location with data, highest average PHP first.
     *
     * @param  Collection<int, object>  $points
     * @return list<array<string, mixed>>
     */
    private function byLocation(Collection $points): array
    {
        return $points->groupBy('location_id')->map(function (Collection $group) {
            $counts = $group->countBy('category');

            return [
                'location' => $group->first()->location_name,
                'data_points' => $group->count(),
                'average' => $this->average($group),
                'categories' => collect(PhpCategory::cases())->mapWithKeys(fn (PhpCategory $category) => [$category->value => $counts[$category->value] ?? 0]),
            ];
        })->sortByDesc('average')->values()->all();
    }

    /**
     * Every month from the first to the last examination, including months without any,
     * so the time axis has no hidden gaps.
     *
     * @param  Collection<int, object>  $points
     * @param  Collection<int, mixed>  $examinationDates
     * @return list<array{month: string, label: string, examinations: int, data_points: int, average: ?float}>
     */
    private function byMonth(Collection $points, Collection $examinationDates): array
    {
        if ($examinationDates->isEmpty()) {
            return [];
        }

        $monthOf = fn ($date) => Carbon::parse($date)->format('Y-m');
        $pointsByMonth = $points->groupBy(fn (object $point) => $monthOf($point->examined_at));
        $examinationsByMonth = $examinationDates->countBy($monthOf);

        $months = [];
        $month = Carbon::parse($examinationDates->min())->startOfMonth();
        $last = Carbon::parse($examinationDates->max())->startOfMonth();

        while ($month->lte($last)) {
            $key = $month->format('Y-m');
            $monthPoints = $pointsByMonth->get($key, collect());
            $months[] = [
                'month' => $key,
                'label' => $month->translatedFormat('M Y'),
                'examinations' => $examinationsByMonth->get($key, 0),
                'data_points' => $monthPoints->count(),
                'average' => $this->average($monthPoints),
            ];
            $month->addMonth();
        }

        return $months;
    }
}
