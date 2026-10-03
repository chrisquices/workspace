<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('keys', function (Blueprint $table) {
            $table->id();
            $table->string('uid')->unique();
            $table->foreignId('category_id')->nullable()->constrained()->nullOnDelete();
            $table->enum('type', [
                'password',
                'bank_account',
                'credit_card',
                'crypto_wallet',
                'recovery_codes',
                'api_key',
                'ssh_key',
                'database_credential',
                'license_key',
            ]);

            // Shared
            $table->string('name');

            // Password
            $table->string('password_website_url')->nullable();
            $table->string('password_username')->nullable();
            $table->string('password_password')->nullable();

            // Bank Account
            $table->string('bank_account_bank_name')->nullable();
            $table->string('bank_account_account_type')->nullable();
            $table->string('bank_account_account_number')->nullable();
            $table->string('bank_account_routing_number')->nullable();

            // Credit Card
            $table->string('credit_card_cardholder_name')->nullable();
            $table->string('credit_card_number')->nullable();
            $table->string('credit_card_expiry_month')->nullable();
            $table->string('credit_card_expiry_year')->nullable();
            $table->string('credit_card_cvv')->nullable();
            $table->text('credit_card_billing_address')->nullable();

            // Crypto Wallet
            $table->string('crypto_wallet_wallet_address')->nullable();
            $table->longText('crypto_wallet_seed_phrase')->nullable();
            $table->longText('crypto_wallet_private_key')->nullable();

            // Recovery Codes
            $table->longText('recovery_codes_codes')->nullable();

            // API Keys
            $table->string('api_key_url')->nullable();
            $table->string('api_key_key')->nullable();

            // SSH Keys
            $table->longText('ssh_key_public_key')->nullable();
            $table->longText('ssh_key_private_key')->nullable();

            // Database Credentials
            $table->string('database_credential_host')->nullable();
            $table->string('database_credential_port')->nullable();
            $table->string('database_credential_database_name')->nullable();
            $table->string('database_credential_user')->nullable();
            $table->string('database_credential_password')->nullable();

            // License Keys
            $table->string('license_key_owner_email')->nullable();
            $table->longText('license_key_file')->nullable();

            $table->text('notes')->nullable();
            $table->boolean('is_favorite')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('keys');
    }
};
