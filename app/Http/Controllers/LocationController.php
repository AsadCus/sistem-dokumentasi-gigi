<?php

namespace App\Http\Controllers;

use App\Http\Requests\LocationRequest;
use App\Models\Location;
use App\Support\TableQuery;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class LocationController extends Controller
{
    public function index(Request $request): Response
    {
        $table = TableQuery::fromRequest($request, ['name', 'respondents_count', 'created_at'], 'name');

        // Locations are shared master data; the respondent count only covers what the user may see.
        $locations = Location::query()
            ->withCount(['respondents' => fn ($respondents) => $respondents->visibleTo($request->user())])
            ->when($table->search, fn ($query, $search) => $query->where(fn ($query) => $query
                ->where('name', 'like', "%{$search}%")
                ->orWhere('address', 'like', "%{$search}%")))
            ->orderBy($table->sort, $table->direction)
            ->orderBy('id')
            ->paginate($table->perPage)
            ->withQueryString()
            ->through(fn (Location $location) => [
                'id' => $location->id,
                'name' => $location->name,
                'address' => $location->address,
                'respondents_count' => $location->respondents_count,
                'created_at' => $location->created_at?->toDateString(),
            ]);

        return Inertia::render('locations/index', [
            'locations' => $locations,
            'filters' => $table->toArray(),
        ]);
    }

    /** Options for the creatable location select. */
    public function options(Request $request): JsonResponse
    {
        $search = trim((string) $request->query('search', ''));

        $locations = Location::query()
            ->when($search !== '', fn ($query) => $query->where('name', 'like', "%{$search}%"))
            ->orderBy('name')
            ->limit(20)
            ->get(['id', 'name']);

        return response()->json($locations);
    }

    public function store(LocationRequest $request): RedirectResponse
    {
        Location::create($request->validated());

        return back()->with('success', 'Lokasi ditambahkan.');
    }

    public function update(LocationRequest $request, Location $location): RedirectResponse
    {
        $location->update($request->validated());

        return back()->with('success', 'Lokasi diperbarui.');
    }

    public function destroy(Location $location): RedirectResponse
    {
        // Deleted respondents still point at the location, so they count too.
        if ($location->respondents()->withTrashed()->exists()) {
            return back()->with('error', "Lokasi \"{$location->name}\" masih dipakai oleh responden dan tidak bisa dihapus.");
        }

        $location->delete();

        return back()->with('success', 'Lokasi dihapus.');
    }
}
