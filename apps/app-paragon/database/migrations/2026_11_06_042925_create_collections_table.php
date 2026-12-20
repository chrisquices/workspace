<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('collections', function (Blueprint $table) {
            $table->id();
            $table->uuid('uid')->unique();
            $table->foreignId('space_id')->constrained();
            $table->string('name');
            $table->unsignedInteger('position');
            $table->timestamps();
            $table->index(['space_id', 'position']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('collections');
    }
};
