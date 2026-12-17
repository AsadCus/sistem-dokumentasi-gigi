<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('examinations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('respondent_id')->constrained()->restrictOnDelete();
            $table->date('examined_at')->index();
            // Used only while the examination has no folders.
            $table->decimal('php_score', 3, 2)->nullable();
            $table->string('php_category', 20)->nullable()->index();
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['respondent_id', 'examined_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('examinations');
    }
};
