<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The researcher who owns the respondent. A user who still owns respondents
     * cannot be deleted, so their data is never left without an owner.
     */
    public function up(): void
    {
        Schema::table('respondents', function (Blueprint $table) {
            $table->foreignId('created_by')->nullable()->after('location_id')->constrained('users')->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('respondents', function (Blueprint $table) {
            $table->dropConstrainedForeignId('created_by');
        });
    }
};
