<?php

namespace App\Providers;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     *
     * When APP_URL is https, every generated URL is https too (asset and redirect URLs stay right
     * even if a request reaches PHP over plain http). In production, commands that wipe the database
     * (migrate:fresh, migrate:reset, db:wipe) refuse to run, so research data cannot be lost by a typo.
     */
    public function boot(): void
    {
        URL::forceHttps(str_starts_with((string) config('app.url'), 'https://'));
        DB::prohibitDestructiveCommands($this->app->isProduction());
    }
}
