<?php

namespace App\Support;

use App\Models\Examination;
use App\Models\User;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/**
 * Every PHP Index data point the user may see, as one query: the score of each examination
 * without folders, plus the score of each first-level folder. Rows have `examination_id`,
 * `score` and `category`; unscored entries are left out.
 *
 * An examination never has its own score once it has folders (CreateExamination enforces this),
 * so the two parts never count the same examination twice.
 */
final class PhpDataPoints
{
    public static function for(User $user): Builder
    {
        $visible = Examination::query()->visibleTo($user)->select('examinations.id');

        $examinationScores = DB::table('examinations')
            ->select(['id as examination_id', 'php_score as score', 'php_category as category'])
            ->whereNotNull('php_score')
            ->whereIn('id', $visible);

        $folderScores = DB::table('examination_folders')
            ->select(['examination_id', 'php_score as score', 'php_category as category'])
            ->whereNull('parent_id')
            ->whereNotNull('php_score')
            ->whereIn('examination_id', $visible);

        return DB::query()->fromSub($examinationScores->unionAll($folderScores), 'php_points');
    }
}
