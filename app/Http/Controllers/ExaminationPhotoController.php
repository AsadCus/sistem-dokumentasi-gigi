<?php

namespace App\Http\Controllers;

use App\Actions\RenderAnnotatedPhoto;
use App\Http\Requests\UpdatePhotoAnnotationsRequest;
use App\Models\Examination;
use App\Models\ExaminationPhoto;
use App\Support\PhotoAnnotations;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Serves patient photos from the private disk, only to users who may see the examination,
 * and saves the markings drawn on them.
 */
class ExaminationPhotoController extends Controller
{
    public function show(ExaminationPhoto $photo, string $variant = 'full'): StreamedResponse
    {
        Gate::authorize('view', $this->examinationOf($photo));

        $path = $variant === 'thumb' && $photo->thumb_path ? $photo->thumb_path : $photo->path;
        abort_unless(Storage::disk('local')->exists($path), 404);

        return Storage::disk('local')->response($path, null, [
            'Cache-Control' => 'private, max-age=604800',
        ]);
    }

    /**
     * The photo with its markings drawn in, as a JPEG download named after the respondent and date.
     */
    public function download(ExaminationPhoto $photo, RenderAnnotatedPhoto $render): Response
    {
        $examination = $this->examinationOf($photo);
        Gate::authorize('view', $examination);
        abort_unless(Storage::disk('local')->exists($photo->path), 404);

        $examination->loadMissing('respondent');
        $name = Str::slug("{$examination->respondent->code} {$examination->respondent->name} {$examination->examined_at->toDateString()} foto {$photo->id}").'.jpg';

        return response($render->handle($photo), 200, [
            'Content-Type' => 'image/jpeg',
            'Content-Disposition' => "attachment; filename=\"{$name}\"",
            'Cache-Control' => 'private, no-store',
        ]);
    }

    public function updateAnnotations(UpdatePhotoAnnotationsRequest $request, ExaminationPhoto $photo): JsonResponse
    {
        Gate::authorize('update', $this->examinationOf($photo));

        $photo->update(['annotations' => PhotoAnnotations::normalize($request->validated('annotations'))]);

        return response()->json(['annotations' => $photo->annotations]);
    }

    private function examinationOf(ExaminationPhoto $photo): Examination
    {
        $examination = $photo->examination;
        abort_if($examination === null, 404);

        return $examination;
    }
}
