<?php

use Illuminate\Support\Facades\Schedule;

// Needs a cron entry for `php artisan schedule:run` on the server (Hostinger: hPanel > Advanced > Cron Jobs).
Schedule::command('photos:prune-temporary')->daily();
