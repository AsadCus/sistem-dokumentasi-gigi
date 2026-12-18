<?php

namespace App\Support;

use App\Models\Examination;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder as EloquentBuilder;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/**
 * Every PHP Index data point the user may see, as one query: the score of each examination
 * without folders, plus the score of each first-level folder. Rows have `examination_id`,
 * `score`, `category`, `examined_at`, `location_id` and `location_name`; unscored entries are left out.
 *
 * An examination never has its own score once it has folders (CreateExamination and
 * UpdateExamination enforce this), so the two parts never count the same examination twice.
 */
final class PhpDataPoints
{
    /**
     * @param  array{location?: ?int, from?: ?string, to?: ?string, researcher?: ?int}  $filters
     */
    public static function for(User $user, array $filters = []): Builder
    {
        $visible = self::examinations($user, $filters)->select('examinations.id');

        $examinationScores = DB::table('examinations')
            ->select(['id as examination_id', 'php_score as score', 'php_category as category'])
            ->whereNotNull('php_score')
            ->whereIn('id', $visible);

        $folderScores = DB::table('examination_folders')
            ->select(['examination_id', 'php_score as score', 'php_category as category'])
            ->whereNull('parent_id')
            ->whereNotNull('php_score')
            ->whereIn('examination_id', $visible);

        return DB::query()
            ->fromSub($examinationScores->unionAll($folderScores), 'php_points')
            ->join('examinations', 'examinations.id', '=', 'php_points.examination_id')
            ->join('respondents', 'respondents.id', '=', 'examinations.respondent_id')
            ->join('locations', 'locations.id', '=', 'respondents.location_id')
            ->select([
                'php_points.examination_id',
                'php_points.score',
                'php_points.category',
                'examinations.examined_at',
                'locations.id as location_id',
                'locations.name as location_name',
            ]);
    }

    /**
     * The examinations the user may see, narrowed by the analysis filters. The researcher filter
     * only applies for admins (others only see their own data anyway).
     *
     * @param  array{location?: ?int, from?: ?string, to?: ?string, researcher?: ?int}  $filters
     * @return EloquentBuilder<Examination>
     */
    public static function examinations(User $user, array $filters = []): EloquentBuilder
    {
        return Examination::query()
            ->visibleTo($user)
            ->when($filters['location'] ?? null, fn (EloquentBuilder $query, $location) => $query
                ->whereHas('respondent', fn (EloquentBuilder $respondents) => $respondents->where('location_id', $location)))
            ->when($user->isAdmin() ? ($filters['researcher'] ?? null) : null, fn (EloquentBuilder $query, $researcher) => $query
                ->whereHas('respondent', fn (EloquentBuilder $respondents) => $respondents->where('created_by', $researcher)))
            ->when($filters['from'] ?? null, fn (EloquentBuilder $query, $from) => $query->whereDate('examined_at', '>=', $from))
            ->when($filters['to'] ?? null, fn (EloquentBuilder $query, $to) => $query->whereDate('examined_at', '<=', $to));
    }
}
