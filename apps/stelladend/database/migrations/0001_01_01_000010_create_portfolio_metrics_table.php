<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('portfolio_metrics', function (Blueprint $table) {
            $table->id();
            $table->foreignId('portfolio_id')->unique()->constrained();
            $table->decimal('current_cash_available', 20, 5);
            $table->decimal('current_market_value', 20, 5);
            $table->decimal('current_total_value', 20, 5);
            $table->decimal('current_gain_loss_in_dollar', 20, 5);
            $table->decimal('current_gain_loss_in_percentage', 20, 5);
            $table->unsignedInteger('current_holdings_count');
            $table->decimal('current_dividend_yield', 20, 5);
            $table->decimal('current_monthly_income', 20, 5);
            $table->decimal('current_annual_income', 20, 5);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('portfolio_metrics');
    }
};
