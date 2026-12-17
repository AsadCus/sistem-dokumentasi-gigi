<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('examination_folders', function (Blueprint $table) {
            $table->id();
            $table->foreignId('examination_id')->constrained()->cascadeOnDelete();
            $table->foreignId('parent_id')->nullable()->constrained('examination_folders')->cascadeOnDelete();
            $table->unsignedTinyInteger('depth')->default(1);
            $table->string('name');
            // Only first-level folders (depth 1) carry a PHP Index.
            $table->decimal('php_score', 3, 2)->nullable();
            $table->string('php_category', 20)->nullable()->index();
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('examination_folders');
    }
};
