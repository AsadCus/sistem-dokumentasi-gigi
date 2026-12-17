<?php

use App\Http\Controllers\LocationController;
use App\Http\Controllers\RespondentController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::redirect('/', '/dashboard')->name('home');

Route::middleware(['auth'])->group(function () {
    Route::get('dashboard', function () {
        return Inertia::render('dashboard');
    })->name('dashboard');

    Route::get('locations/options', [LocationController::class, 'options'])->name('locations.options');
    Route::resource('locations', LocationController::class)->only(['index', 'store', 'update', 'destroy']);

    Route::resource('respondents', RespondentController::class);
});

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
