<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('xai_prompts', function (Blueprint $table) {
            $table->id();
            $table->string('uid')->unique();
            $table->foreignId('category_id')->constrained('categories');
            $table->string('name');
            $table->text('prompt');
            $table->integer('order')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('xai_prompts');
    }
};
