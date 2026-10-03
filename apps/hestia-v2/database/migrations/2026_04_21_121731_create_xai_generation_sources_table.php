<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('xai_generation_files', function (Blueprint $table) {
            $table->id();
            $table->foreignId('generation_id')->constrained('xai_generations')->cascadeOnDelete();
            $table->string('type'); // input, output
            $table->foreignId('file_id')->constrained('files')->cascadeOnDelete();
            $table->integer('order')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('xai_generation_files');
    }
};
