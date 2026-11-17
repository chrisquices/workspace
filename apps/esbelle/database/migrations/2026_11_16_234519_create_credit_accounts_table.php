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
        Schema::create('credit_accounts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->restrictOnDelete();
            $table->decimal('balance', 20, 12)->default(0)->comment('Posted USD balance, including funds currently reserved.');
            $table->decimal('reserved_amount', 20, 12)->default(0)->comment('USD held for pending generations; available balance is balance minus reserved_amount.');
            $table->timestampsTz();
        });

        DB::statement(<<<'SQL'
            ALTER TABLE credit_accounts
                ADD CONSTRAINT credit_accounts_valid_balance CHECK (
                    balance >= 0 AND reserved_amount >= 0 AND reserved_amount <= balance
                )
            SQL);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('credit_accounts');
    }
};
