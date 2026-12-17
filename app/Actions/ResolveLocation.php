<?php

namespace App\Actions;

use App\Models\Location;

/**
 * Turns a location picked or typed in a creatable select into a location id.
 * A typed name that matches an existing location (ignoring case) reuses it.
 */
class ResolveLocation
{
    public static function handle(?int $locationId, ?string $locationName): int
    {
        if ($locationId) {
            return $locationId;
        }

        $name = trim((string) $locationName);

        $existing = Location::query()->whereRaw('LOWER(name) = ?', [mb_strtolower($name)])->first();

        return ($existing ?? Location::create(['name' => $name]))->id;
    }
}
