<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('downloads', function (Blueprint $table) {
            $table->id();
            $table->foreignId('category_id')->index()->constrained()->cascadeOnDelete();
            $table->string('uid')->unique();
            $table->string('source');
            $table->string('url');
            $table->string('title')->nullable();
            $table->string('filename')->nullable();
            $table->string('variant')->default('default');
            $table->integer('downloaded_items')->default(0);
            $table->integer('total_items');
            $table->enum('status', ['queued', 'downloading', 'completed', 'failed', 'cancelled'])->default('queued');
            $table->timestamps();
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('downloads');
    }
};
