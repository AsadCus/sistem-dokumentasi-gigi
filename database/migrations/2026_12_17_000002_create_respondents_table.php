<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('respondents', function (Blueprint $table) {
            $table->id();
            // Filled right after insert from the id (R-001), so it is never reused.
            $table->string('code', 20)->nullable()->unique();
            $table->string('name')->index();
            $table->char('gender', 1);
            $table->date('birth_date');
            $table->foreignId('location_id')->constrained()->restrictOnDelete();
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('respondents');
    }
};
