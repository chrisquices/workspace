<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('zone_shapes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('zone_id')->constrained()->cascadeOnDelete();
            $table->string('shape_uid');
            $table->text('description')->nullable();
            $table->timestamps();
            $table->unique(['zone_id', 'shape_uid']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('zone_shapes');
    }
};
