<?php

namespace App\Http\Controllers;

use App\Http\Requests\PhotoUploadRequest;
use App\Support\TemporaryPhotos;
use Illuminate\Http\JsonResponse;

/**
 * Receives one photo at a time while the examination form is being filled in.
 * The returned token is sent with the form when it is saved.
 */
class PhotoUploadController extends Controller
{
    public function store(PhotoUploadRequest $request): JsonResponse
    {
        $token = TemporaryPhotos::store($request->file('photo'), $request->user());

        return response()->json(['token' => $token], 201);
    }
}
