<?php

namespace Tests\Feature;

use App\Providers\AppServiceProvider;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

class ProductionSafeguardsTest extends TestCase
{
    protected function tearDown(): void
    {
        // Leave the application as other tests expect it (RefreshDatabase needs migrate:fresh).
        DB::prohibitDestructiveCommands(false);
        URL::forceHttps(false);

        parent::tearDown();
    }

    private function bootFor(string $environment, string $url): void
    {
        $this->app['env'] = $environment;
        config(['app.url' => $url]);
        (new AppServiceProvider($this->app))->boot();
    }

    public function test_urls_are_https_when_app_url_is_https(): void
    {
        $this->bootFor('production', 'https://gigi.example.com');

        $this->assertStringStartsWith('https://', url('/dashboard'));
    }

    public function test_urls_follow_the_request_when_app_url_is_http(): void
    {
        $this->bootFor('production', 'http://gigi.example.com');

        $this->assertStringStartsWith('http://', url('/dashboard'));
    }

    public function test_commands_that_wipe_the_database_are_refused_in_production(): void
    {
        $this->bootFor('production', 'https://gigi.example.com');

        $this->artisan('migrate:fresh', ['--force' => true])->assertFailed();
        $this->artisan('db:wipe', ['--force' => true])->assertFailed();
    }
}
