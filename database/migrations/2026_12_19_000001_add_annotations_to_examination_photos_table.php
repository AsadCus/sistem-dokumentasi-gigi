<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Free-hand markings drawn on a photo, kept apart from the image so the original is never altered.
     */
    public function up(): void
    {
        Schema::table('examination_photos', function (Blueprint $table) {
            $table->json('annotations')->nullable()->after('notes');
        });
    }

    public function down(): void
    {
        Schema::table('examination_photos', function (Blueprint $table) {
            $table->dropColumn('annotations');
        });
    }
};
