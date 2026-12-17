<?php

namespace App\Support;

use Illuminate\Http\Request;

/**
 * Search, sort and pagination parameters for a server-side datatable,
 * read from the query string and limited to known values.
 */
final class TableQuery
{
    public const PER_PAGE_OPTIONS = [10, 25, 50, 100];

    public function __construct(
        public readonly ?string $search,
        public readonly string $sort,
        public readonly string $direction,
        public readonly int $perPage,
    ) {}

    /**
     * @param  list<string>  $sortable
     */
    public static function fromRequest(Request $request, array $sortable, string $defaultSort, string $defaultDirection = 'asc'): self
    {
        $sort = $request->query('sort');
        $direction = $request->query('direction');
        $perPage = (int) $request->query('per_page');
        $search = trim(mb_substr((string) $request->query('search', ''), 0, 100));

        return new self(
            search: $search === '' ? null : $search,
            sort: in_array($sort, $sortable, true) ? $sort : $defaultSort,
            direction: in_array($direction, ['asc', 'desc'], true) ? $direction : $defaultDirection,
            perPage: in_array($perPage, self::PER_PAGE_OPTIONS, true) ? $perPage : self::PER_PAGE_OPTIONS[0],
        );
    }

    /**
     * @return array{search: ?string, sort: string, direction: string, per_page: int}
     */
    public function toArray(): array
    {
        return [
            'search' => $this->search,
            'sort' => $this->sort,
            'direction' => $this->direction,
            'per_page' => $this->perPage,
        ];
    }
}
