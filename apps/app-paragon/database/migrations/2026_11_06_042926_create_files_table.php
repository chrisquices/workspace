<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('files', function (Blueprint $table) {
            $table->id();
            $table->uuid('uid')->unique();
            $table->foreignId('user_id')->constrained();
            $table->foreignId('space_id')->constrained();
            $table->foreignId('collection_id')->nullable()->constrained();
            $table->foreignId('parent_id')->nullable()->constrained('files')->nullOnDelete();
            $table->string('client_id', 32);
            $table->string('name');
            $table->string('extension', 20);
            $table->string('disk', 50);
            $table->string('path');
            $table->string('mime_type');
            $table->unsignedBigInteger('size');
            $table->unsignedInteger('width')->nullable();
            $table->unsignedInteger('height')->nullable();
            $table->double('duration')->nullable();
            $table->string('artist')->nullable();
            $table->string('thumbnail_path')->nullable();
            $table->string('thumbnail_animated_path')->nullable();
            $table->boolean('supports_thumbnail')->default(false);
            $table->boolean('thumbnail_pending')->default(false);
            $table->timestamps();
            $table->softDeletes();
            $table->uuid('trash_root_uid')->nullable();
            $table->string('tag_status', 16)->nullable();

            $table->index(['collection_id', 'parent_id', 'created_at']);
            $table->index(['space_id', 'deleted_at', 'trash_root_uid']);
            $table->index('parent_id');
            $table->unique(['user_id', 'client_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('files');
    }
};
