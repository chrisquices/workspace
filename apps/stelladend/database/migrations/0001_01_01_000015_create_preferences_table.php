<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('preferences', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained();
            $table->string('secondary_currency_code', 3)->nullable();
            $table->string('theme');
            $table->boolean('is_ex_dividend_reminder_notification_enabled')->default(true);
            $table->boolean('is_payment_reminder_notification_enabled')->default(true);
            $table->boolean('is_dividend_raise_notification_enabled')->default(true);
            $table->boolean('has_been_welcomed')->default(false);
            $table->timestamps();

            $table->unique('user_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('preferences');
    }
};
