<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('preferences', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('theme')->default('light');

            $table->integer('music_default_volume')->default(100);
            $table->enum('music_default_repeat', ['all', 'one', 'off'])->default('all');
            $table->boolean('music_default_shuffle')->default(false);
            $table->float('music_default_speed')->default(1.0);
            $table->string('music_last_playing_song_uid')->nullable();

            $table->json('index_banned_keywords');
            $table->json('index_favorite_keywords');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('preferences');
    }
};
