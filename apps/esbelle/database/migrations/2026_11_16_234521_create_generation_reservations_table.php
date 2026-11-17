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
        Schema::create('generation_reservations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('generation_id')->unique();
            $table->foreignId('user_id')->constrained('credit_accounts', 'user_id')->restrictOnDelete();
            $table->decimal('amount', 20, 12)->comment('Maximum user charge reserved in USD, including the 25% markup.');
            $table->enum('status', ['held', 'captured', 'released'])->default('held');
            $table->timestampTz('settled_at')->nullable();
            $table->timestampsTz();

            $table->foreign(['generation_id', 'user_id'])
                ->references(['id', 'user_id'])
                ->on('generations')
                ->restrictOnDelete();
            $table->index(['user_id', 'status']);
        });

        DB::statement(<<<'SQL'
            ALTER TABLE generation_reservations
                ADD CONSTRAINT generation_reservations_nonnegative_amount CHECK (amount >= 0),
                ADD CONSTRAINT generation_reservations_settlement CHECK (
                    (status = 'held' AND settled_at IS NULL)
                    OR (status IN ('captured', 'released') AND settled_at IS NOT NULL)
                )
            SQL);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('generation_reservations');
    }
};
