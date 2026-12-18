<?php

namespace App\Support;

use App\Models\Examination;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

/**
 * The examinations shown in Storage Data for the given search and filters, used by both the
 * list and its Excel export so they always contain the same examinations.
 */
final class StorageDataQuery
{
    /**
     * @param  array{location?: ?int, from?: ?string, to?: ?string, researcher?: ?int, category?: ?string}  $filters
     * @return Builder<Examination>
     */
    public static function for(User $user, array $filters, ?string $search): Builder
    {
        return PhpDataPoints::examinations($user, $filters)
            ->when($search, fn (Builder $query, string $search) => $query->whereHas('respondent', fn (Builder $respondents) => $respondents
                ->where('name', 'like', "%{$search}%")
                ->orWhere('code', 'like', "%{$search}%")))
            // A category matches the examination's own score or any first-level folder's.
            ->when($filters['category'] ?? null, fn (Builder $query, $category) => $query->where(fn (Builder $query) => $query
                ->where('php_category', $category)
                ->orWhereHas('topFolders', fn (Builder $folders) => $folders->where('php_category', $category))));
    }
}
