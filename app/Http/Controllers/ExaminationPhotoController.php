<?php

namespace App\Http\Controllers;

use App\Models\ExaminationPhoto;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Serves patient photos from the private disk, only to users who may see the examination.
 */
class ExaminationPhotoController extends Controller
{
    public function show(ExaminationPhoto $photo, string $variant = 'full'): StreamedResponse
    {
        $examination = $photo->examination;
        abort_if($examination === null, 404);
        Gate::authorize('view', $examination);

        $path = $variant === 'thumb' && $photo->thumb_path ? $photo->thumb_path : $photo->path;
        abort_unless(Storage::disk('local')->exists($path), 404);

        return Storage::disk('local')->response($path, null, [
            'Cache-Control' => 'private, max-age=604800',
        ]);
    }
}
