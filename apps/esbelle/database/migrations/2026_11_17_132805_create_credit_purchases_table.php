<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{

    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('credit_purchases', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique()->comment('Purchase request key used to prevent duplicate credits.');
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->decimal('amount', 20, 12)->comment('Purchased credits in USD.');
            $table->timestampsTz();

            $table->index(['user_id', 'created_at']);
        });

        DB::statement('ALTER TABLE credit_purchases ADD CONSTRAINT credit_purchases_positive_amount CHECK (amount > 0)');
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('credit_purchases');
    }
};
