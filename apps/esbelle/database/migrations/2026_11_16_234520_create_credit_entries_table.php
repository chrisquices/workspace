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
        Schema::create('credit_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('credit_accounts', 'user_id')->restrictOnDelete();
            $table->foreignId('generation_id')->nullable()->unique();
            $table->uuid('operation_key')->unique();
            $table->enum('type', ['purchase', 'generation_charge']);
            $table->decimal('amount', 20, 12)->comment('Signed USD change: positive for purchases, negative for generation charges.');
            $table->timestampTz('created_at')->useCurrent();

            $table->foreign(['generation_id', 'user_id'])
                ->references(['id', 'user_id'])
                ->on('generations')
                ->restrictOnDelete();
            $table->index(['user_id', 'created_at']);
        });

        DB::statement(<<<'SQL'
            ALTER TABLE credit_entries
                ADD CONSTRAINT credit_entries_valid_operation CHECK (
                    (type = 'purchase' AND generation_id IS NULL AND amount > 0)
                    OR (type = 'generation_charge' AND generation_id IS NOT NULL AND amount <= 0)
                )
            SQL);

        DB::unprepared(<<<'SQL'
            CREATE OR REPLACE FUNCTION prevent_credit_entry_changes() RETURNS trigger
            LANGUAGE plpgsql AS $$
            BEGIN
                RAISE EXCEPTION 'Credit entries are immutable.' USING ERRCODE = '23514';
            END;
            $$;

            CREATE TRIGGER credit_entries_immutable
                BEFORE UPDATE OR DELETE ON credit_entries
                FOR EACH ROW EXECUTE FUNCTION prevent_credit_entry_changes();
            SQL);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('credit_entries');
        DB::statement('DROP FUNCTION IF EXISTS prevent_credit_entry_changes()');
    }
};
