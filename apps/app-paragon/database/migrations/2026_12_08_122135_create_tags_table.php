<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tag_groups', function (Blueprint $table): void {
            $table->id();
            $table->string('code')->unique();
            $table->string('name');
            $table->string('category', 24)->default('general');
            $table->unsignedInteger('sort_order')->unique();
        });

        Schema::create('tags', function (Blueprint $table): void {
            $table->id();
            $table->text('name');
            $table->string('code')->index();
            $table->foreignId('tag_group_id')->constrained()->restrictOnDelete();
            $table->unsignedInteger('sort_order')->nullable();
            $table->unique(['tag_group_id', 'code']);
            $table->index(['tag_group_id', 'sort_order']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tags');
        Schema::dropIfExists('tag_groups');
    }
};
