<?php

namespace App\Helpers;

use App\Models\Key;
use Illuminate\Encryption\Encrypter;

class KeyHelper
{
    public static function formatKey(Key $key): array
    {
        $uid = $key->uid;
        $type = $key->type;
        $name = $key->name;

        // Password
        $passwordWebsiteUrl = $key->password_website_url;
        $passwordUsername = $key->password_username;
        $passwordPassword = $key->password_password;

        // Bank Account
        $bankAccountBankName = $key->bank_account_bank_name;
        $bankAccountAccountType = $key->bank_account_account_type;
        $bankAccountAccountNumber = $key->bank_account_account_number;
        $bankAccountRoutingNumber = $key->bank_account_routing_number;

        // Credit Card
        $creditCardCardholderName = $key->credit_card_cardholder_name;
        $creditCardNumber = $key->credit_card_number;
        $creditCardExpiryMonth = $key->credit_card_expiry_month;
        $creditCardExpiryYear = $key->credit_card_expiry_year;
        $creditCardCvv = $key->credit_card_cvv;
        $creditCardBillingAddress = $key->credit_card_billing_address;

        // Crypto Wallet
        $cryptoWalletWalletAddress = $key->crypto_wallet_wallet_address;
        $cryptoWalletSeedPhrase = $key->crypto_wallet_seed_phrase;
        $cryptoWalletPrivateKey = $key->crypto_wallet_private_key;

        // Recovery Codes
        $recoveryCodesCodes = $key->recovery_codes_codes;

        // API Key
        $apiKeyUrl = $key->api_key_url;
        $apiKeyKey = $key->api_key_key;

        // SSH Key
        $sshKeyPublicKey = $key->ssh_key_public_key;
        $sshKeyPrivateKey = $key->ssh_key_private_key;

        // Database Credential
        $databaseCredentialHost = $key->database_credential_host;
        $databaseCredentialPort = $key->database_credential_port;
        $databaseCredentialDatabaseName = $key->database_credential_database_name;
        $databaseCredentialUser = $key->database_credential_user;
        $databaseCredentialPassword = $key->database_credential_password;

        // License Key
        $licenseKeyOwnerEmail = $key->license_key_owner_email;
        $licenseKeyFile = $key->license_key_file;

        // Universal
        $notes = $key->notes;
        $isFavorite = $key->is_favorite;

        return [
            'uid' => $uid,
            'type' => $type,
            'name' => $name,

            // Password
            'passwordWebsiteUrl' => $passwordWebsiteUrl,
            'passwordUsername' => $passwordUsername,
            'passwordPassword' => $passwordPassword,

            // Bank Account
            'bankAccountBankName' => $bankAccountBankName,
            'bankAccountAccountType' => $bankAccountAccountType,
            'bankAccountAccountNumber' => $bankAccountAccountNumber,
            'bankAccountRoutingNumber' => $bankAccountRoutingNumber,

            // Credit Card
            'creditCardCardholderName' => $creditCardCardholderName,
            'creditCardNumber' => $creditCardNumber,
            'creditCardExpiryMonth' => $creditCardExpiryMonth,
            'creditCardExpiryYear' => $creditCardExpiryYear,
            'creditCardCvv' => $creditCardCvv,
            'creditCardBillingAddress' => $creditCardBillingAddress,

            // Crypto Wallet
            'cryptoWalletWalletAddress' => $cryptoWalletWalletAddress,
            'cryptoWalletSeedPhrase' => $cryptoWalletSeedPhrase,
            'cryptoWalletPrivateKey' => $cryptoWalletPrivateKey,

            // Recovery Codes
            'recoveryCodesCodes' => $recoveryCodesCodes,

            // API Key
            'apiKeyUrl' => $apiKeyUrl,
            'apiKeyKey' => $apiKeyKey,

            // SSH Key
            'sshKeyPublicKey' => $sshKeyPublicKey,
            'sshKeyPrivateKey' => $sshKeyPrivateKey,

            // Database Credential
            'databaseCredentialHost' => $databaseCredentialHost,
            'databaseCredentialPort' => $databaseCredentialPort,
            'databaseCredentialDatabaseName' => $databaseCredentialDatabaseName,
            'databaseCredentialUser' => $databaseCredentialUser,
            'databaseCredentialPassword' => $databaseCredentialPassword,

            // License Key
            'licenseKeyOwnerEmail' => $licenseKeyOwnerEmail,
            'licenseKeyFile' => $licenseKeyFile,

            // Universal
            'notes' => $notes,
            'isFavorite' => $isFavorite,
            'favicon' => null,
        ];
    }

    private static function encrypter(): Encrypter
    {
        return new Encrypter(
            substr(hash('sha256', config('hestia.encryption.key'), true), 0, 32),
            'AES-256-CBC'
        );
    }

    public static function encrypt(string $value): string
    {
        return self::encrypter()->encryptString($value);
    }

    public static function decrypt(string $value): string
    {
        return self::encrypter()->decryptString($value);
    }

    public static function isUnlocked(): bool
    {
        $unlockedAt = session('keys_unlocked_at');

        if (! $unlockedAt || $unlockedAt === true) {
            return false;
        }

        return now()->timestamp < ($unlockedAt + (5 * 60));
    }

    public static function remainingSeconds(): int
    {
        $unlockedAt = session('keys_unlocked_at');

        if (! $unlockedAt || $unlockedAt === true) {
            return 0;
        }

        return max(0, ($unlockedAt + (5 * 60)) - now()->timestamp);
    }
}
