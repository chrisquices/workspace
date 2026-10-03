<?php

namespace App\Helpers;

use App\Models\Key;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class KeyHelper
{
    public static function formatKey(Key $key): array
    {
        return [
            'uid' => $key->uid,
            'type' => $key->type,
            'name' => $key->name,
            // Password
            'passwordWebsiteUrl' => $key->password_website_url,
            'passwordUsername' => $key->password_username,
            'passwordPassword' => $key->password_password,
            // Bank Account
            'bankAccountBankName' => $key->bank_account_bank_name,
            'bankAccountAccountType' => $key->bank_account_account_type,
            'bankAccountAccountNumber' => $key->bank_account_account_number,
            'bankAccountRoutingNumber' => $key->bank_account_routing_number,
            // Credit Card
            'creditCardCardholderName' => $key->credit_card_cardholder_name,
            'creditCardNumber' => $key->credit_card_number,
            'creditCardExpiryMonth' => $key->credit_card_expiry_month,
            'creditCardExpiryYear' => $key->credit_card_expiry_year,
            'creditCardCvv' => $key->credit_card_cvv,
            'creditCardBillingAddress' => $key->credit_card_billing_address,
            // Crypto Wallet
            'cryptoWalletWalletAddress' => $key->crypto_wallet_wallet_address,
            'cryptoWalletSeedPhrase' => $key->crypto_wallet_seed_phrase,
            'cryptoWalletPrivateKey' => $key->crypto_wallet_private_key,
            // Recovery Codes
            'recoveryCodesCodes' => $key->recovery_codes_codes,
            // API Key
            'apiKeyUrl' => $key->api_key_url,
            'apiKeyKey' => $key->api_key_key,
            // SSH Key
            'sshKeyPublicKey' => $key->ssh_key_public_key,
            'sshKeyPrivateKey' => $key->ssh_key_private_key,
            // Database Credential
            'databaseCredentialHost' => $key->database_credential_host,
            'databaseCredentialPort' => $key->database_credential_port,
            'databaseCredentialDatabaseName' => $key->database_credential_database_name,
            'databaseCredentialUser' => $key->database_credential_user,
            'databaseCredentialPassword' => $key->database_credential_password,
            // License Key
            'licenseKeyOwnerEmail' => $key->license_key_owner_email,
            'licenseKeyFile' => $key->license_key_file,
            // Universal
            'notes' => $key->notes,
            'isFavorite' => $key->is_favorite,
            'favicon' => null,
        ];
    }

    private static function encrypter(): \Illuminate\Encryption\Encrypter
    {
        return new \Illuminate\Encryption\Encrypter(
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
        try {
            return self::encrypter()->decryptString($value);
        } catch (\Throwable) {
            return '';
        }
    }

    public static function getUrlMetadata(string $url): array
    {
        try {
            $response = Http::timeout(10)
                ->withHeaders(['User-Agent' => 'Mozilla/5.0 (compatible; HestiaBot/1.0)'])
                ->get($url);

            if (! $response->successful()) {
                return ['title' => null, 'faviconBase64' => null];
            }

            $html = $response->body();
            $title = null;
            $faviconBase64 = null;

            // Extract <title>
            if (preg_match('/<title[^>]*>(.*?)<\/title>/si', $html, $matches)) {
                $title = trim(html_entity_decode(strip_tags($matches[1])));
            }

            // Extract favicon href
            $faviconUrl = null;

            if (preg_match('/<link[^>]+rel=["\'](?:shortcut )?icon["\'][^>]+href=["\']([^"\']+)["\'][^>]*>/i', $html, $m)) {
                $faviconUrl = $m[1];
            } elseif (preg_match('/<link[^>]+href=["\']([^"\']+)["\'][^>]+rel=["\'](?:shortcut )?icon["\'][^>]*>/i', $html, $m)) {
                $faviconUrl = $m[1];
            }

            if ($faviconUrl) {
                // Resolve relative URLs
                if (! str_starts_with($faviconUrl, 'http')) {
                    $parsed = parse_url($url);
                    $base = $parsed['scheme'].'://'.$parsed['host'];
                    $faviconUrl = $base.'/'.ltrim($faviconUrl, '/');
                }

                $faviconResponse = Http::timeout(5)->get($faviconUrl);

                if ($faviconResponse->successful()) {
                    $mime = $faviconResponse->header('Content-Type') ?? 'image/x-icon';
                    $mime = explode(';', $mime)[0];
                    $faviconBase64 = 'data:'.$mime.';base64,'.base64_encode($faviconResponse->body());
                }
            }

            return ['title' => $title, 'faviconBase64' => $faviconBase64];
        } catch (\Throwable $e) {
            Log::error('[BookmarkService] getUrlMetadata error', ['url' => $url, 'error' => $e->getMessage()]);

            return ['title' => null, 'faviconBase64' => null];
        }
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
