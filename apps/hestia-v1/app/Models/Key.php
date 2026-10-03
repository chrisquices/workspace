<?php

namespace App\Models;

use App\Casts\EncryptedCast;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Key extends Model
{
    protected $fillable = [
        'uid', 'category_id', 'type', 'name',
        // Password
        'password_website_url', 'password_username', 'password_password',
        // Bank Account
        'bank_account_bank_name', 'bank_account_account_type', 'bank_account_account_number', 'bank_account_routing_number',
        // Credit Card
        'credit_card_cardholder_name', 'credit_card_number', 'credit_card_expiry_month', 'credit_card_expiry_year', 'credit_card_cvv', 'credit_card_billing_address',
        // Crypto Wallet
        'crypto_wallet_wallet_address', 'crypto_wallet_seed_phrase', 'crypto_wallet_private_key',
        // Recovery Codes
        'recovery_codes_codes',
        // API Key
        'api_key_url', 'api_key_key',
        // SSH Key
        'ssh_key_public_key', 'ssh_key_private_key',
        // Database Credential
        'database_credential_host', 'database_credential_port', 'database_credential_database_name', 'database_credential_user', 'database_credential_password',
        // License Key
        'license_key_owner_email', 'license_key_file',
        // Universal
        'notes', 'is_favorite',
    ];

    public function casts(): array
    {
        return [
            'name' => EncryptedCast::class,
            // Password
            'password_website_url' => EncryptedCast::class,
            'password_username' => EncryptedCast::class,
            'password_password' => EncryptedCast::class,
            // Bank Account
            'bank_account_bank_name' => EncryptedCast::class,
            'bank_account_account_type' => EncryptedCast::class,
            'bank_account_account_number' => EncryptedCast::class,
            'bank_account_routing_number' => EncryptedCast::class,
            // Credit Card
            'credit_card_cardholder_name' => EncryptedCast::class,
            'credit_card_number' => EncryptedCast::class,
            'credit_card_expiry_month' => EncryptedCast::class,
            'credit_card_expiry_year' => EncryptedCast::class,
            'credit_card_cvv' => EncryptedCast::class,
            'credit_card_billing_address' => EncryptedCast::class,
            // Crypto Wallet
            'crypto_wallet_wallet_address' => EncryptedCast::class,
            'crypto_wallet_seed_phrase' => EncryptedCast::class,
            'crypto_wallet_private_key' => EncryptedCast::class,
            // Recovery Codes
            'recovery_codes_codes' => EncryptedCast::class,
            // API Key
            'api_key_url' => EncryptedCast::class,
            'api_key_key' => EncryptedCast::class,
            // SSH Key
            'ssh_key_public_key' => EncryptedCast::class,
            'ssh_key_private_key' => EncryptedCast::class,
            // Database Credential
            'database_credential_host' => EncryptedCast::class,
            'database_credential_port' => EncryptedCast::class,
            'database_credential_database_name' => EncryptedCast::class,
            'database_credential_user' => EncryptedCast::class,
            'database_credential_password' => EncryptedCast::class,
            // License Key
            'license_key_owner_email' => EncryptedCast::class,
            'license_key_file' => EncryptedCast::class,
            // Universal
            'notes' => EncryptedCast::class,
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }
}
