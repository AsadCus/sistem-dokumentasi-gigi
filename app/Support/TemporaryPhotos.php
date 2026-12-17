<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Contracts\Filesystem\Filesystem;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Photos uploaded while an examination form is being filled in, before it is saved.
 * Each file lives on the private disk under the uploading user's folder and is
 * addressed by a random token, so one user can never attach another user's upload.
 */
final class TemporaryPhotos
{
    private const DIRECTORY = 'tmp-photos';

    public static function disk(): Filesystem
    {
        return Storage::disk('local');
    }

    public static function store(UploadedFile $file, User $user): string
    {
        $token = (string) Str::uuid();

        self::disk()->putFileAs(self::directoryFor($user), $file, $token);

        return $token;
    }

    /** Path on the private disk, or null when the token is unknown for this user. */
    public static function path(User $user, string $token): ?string
    {
        if (! Str::isUuid($token)) {
            return null;
        }

        $path = self::directoryFor($user).'/'.$token;

        return self::disk()->exists($path) ? $path : null;
    }

    public static function delete(User $user, string $token): void
    {
        if ($path = self::path($user, $token)) {
            self::disk()->delete($path);
        }
    }

    /** Delete uploads that were never attached to a saved examination. */
    public static function pruneOlderThan(Carbon $cutoff): int
    {
        $deleted = 0;

        foreach (self::disk()->allFiles(self::DIRECTORY) as $path) {
            if (self::disk()->lastModified($path) < $cutoff->getTimestamp()) {
                self::disk()->delete($path);
                $deleted++;
            }
        }

        return $deleted;
    }

    private static function directoryFor(User $user): string
    {
        return self::DIRECTORY.'/'.$user->id;
    }
}
