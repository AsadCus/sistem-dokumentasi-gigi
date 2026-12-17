<?php

namespace App\Console\Commands;

use App\Support\TemporaryPhotos;
use Illuminate\Console\Command;

class PruneTemporaryPhotos extends Command
{
    protected $signature = 'photos:prune-temporary {--hours=24 : Delete uploads older than this many hours}';

    protected $description = 'Delete photo uploads that were never saved with an examination';

    public function handle(): int
    {
        $deleted = TemporaryPhotos::pruneOlderThan(now()->subHours((int) $this->option('hours')));

        $this->info("Deleted {$deleted} temporary photo(s).");

        return self::SUCCESS;
    }
}
