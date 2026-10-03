<?php

namespace App\Models;

use App\Helpers\KeyHelper;
use Illuminate\Contracts\Database\Eloquent\CastsAttributes;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;
use Stringable;

/**
 * @property int $id
 * @property string $uid
 * @property int $category_id
 * @property string $type
 * @property string $name
 * @property string|null $password_website_url
 * @property string|null $password_username
 * @property string|null $password_password
 * @property string|null $bank_account_bank_name
 * @property string|null $bank_account_account_type
 * @property string|null $bank_account_account_number
 * @property string|null $bank_account_routing_number
 * @property string|null $credit_card_cardholder_name
 * @property string|null $credit_card_number
 * @property string|null $credit_card_expiry_month
 * @property string|null $credit_card_expiry_year
 * @property string|null $credit_card_cvv
 * @property string|null $credit_card_billing_address
 * @property string|null $crypto_wallet_wallet_address
 * @property string|null $crypto_wallet_seed_phrase
 * @property string|null $crypto_wallet_private_key
 * @property string|null $recovery_codes_codes
 * @property string|null $api_key_url
 * @property string|null $api_key_key
 * @property string|null $ssh_key_public_key
 * @property string|null $ssh_key_private_key
 * @property string|null $database_credential_host
 * @property string|null $database_credential_port
 * @property string|null $database_credential_database_name
 * @property string|null $database_credential_user
 * @property string|null $database_credential_password
 * @property string|null $license_key_owner_email
 * @property string|null $license_key_file
 * @property string|null $notes
 * @property bool $is_favorite
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Category $category
 */
class Key extends Model
{
    protected $table = 'keys';

    protected $guarded = [
        'id',
    ];

    public function casts(): array
    {
        $cast = new class implements CastsAttributes, Stringable
        {
            public function __toString(): string
            {
                return 'encrypted';
            }

            public function get($model, $key, $value, $attributes): ?string
            {
                return $value === null ? null : KeyHelper::decrypt($value);
            }

            public function set($model, $key, $value, $attributes): ?string
            {
                return ($value === null || $value === '') ? null : KeyHelper::encrypt($value);
            }
        };

        return [
            'name' => $cast,

            // Password
            'password_website_url' => $cast,
            'password_username' => $cast,
            'password_password' => $cast,

            // Bank Account
            'bank_account_bank_name' => $cast,
            'bank_account_account_type' => $cast,
            'bank_account_account_number' => $cast,
            'bank_account_routing_number' => $cast,

            // Credit Card
            'credit_card_cardholder_name' => $cast,
            'credit_card_number' => $cast,
            'credit_card_expiry_month' => $cast,
            'credit_card_expiry_year' => $cast,
            'credit_card_cvv' => $cast,
            'credit_card_billing_address' => $cast,

            // Crypto Wallet
            'crypto_wallet_wallet_address' => $cast,
            'crypto_wallet_seed_phrase' => $cast,
            'crypto_wallet_private_key' => $cast,

            // Recovery Codes
            'recovery_codes_codes' => $cast,

            // API Key
            'api_key_url' => $cast,
            'api_key_key' => $cast,

            // SSH Key
            'ssh_key_public_key' => $cast,
            'ssh_key_private_key' => $cast,

            // Database Credential
            'database_credential_host' => $cast,
            'database_credential_port' => $cast,
            'database_credential_database_name' => $cast,
            'database_credential_user' => $cast,
            'database_credential_password' => $cast,

            // License Key
            'license_key_owner_email' => $cast,
            'license_key_file' => $cast,

            // Universal
            'notes' => $cast,
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }
}
