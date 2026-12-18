<?php

use App\Http\Controllers\AnalysisController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\ExaminationController;
use App\Http\Controllers\ExaminationPhotoController;
use App\Http\Controllers\LocationController;
use App\Http\Controllers\PhotoUploadController;
use App\Http\Controllers\RespondentController;
use Illuminate\Support\Facades\Route;

Route::redirect('/', '/dashboard')->name('home');

Route::middleware(['auth'])->group(function () {
    Route::get('dashboard', DashboardController::class)->name('dashboard');
    Route::get('analysis', AnalysisController::class)->name('analysis');

    Route::get('locations/options', [LocationController::class, 'options'])->name('locations.options');
    Route::resource('locations', LocationController::class)->only(['index', 'store', 'update', 'destroy']);

    Route::get('respondents/options', [RespondentController::class, 'options'])->name('respondents.options');
    Route::resource('respondents', RespondentController::class);

    Route::get('examinations/export', [ExaminationController::class, 'export'])->name('examinations.export');
    Route::delete('examinations', [ExaminationController::class, 'destroyMany'])->name('examinations.destroy-many');
    Route::resource('examinations', ExaminationController::class);
    Route::post('photo-uploads', [PhotoUploadController::class, 'store'])
        ->middleware('throttle:120,1')
        ->name('photo-uploads.store');
    Route::get('photos/{photo}/download', [ExaminationPhotoController::class, 'download'])->name('photos.download');
    Route::put('photos/{photo}/annotations', [ExaminationPhotoController::class, 'updateAnnotations'])->name('photos.annotations.update');
    Route::get('photos/{photo}/{variant?}', [ExaminationPhotoController::class, 'show'])
        ->whereIn('variant', ['full', 'thumb'])
        ->name('photos.show');
});

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
