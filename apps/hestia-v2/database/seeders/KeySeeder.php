<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Key;
use Illuminate\Database\Seeder;

class KeySeeder extends Seeder
{
    public function run(): void
    {
        $personal = Category::where('module', 'keys')->where('is_default', true)->firstOrFail();

        $keys = [

            // ==================
            // Personal: Password
            // ==================
            [
                'uid' => 'pw-github',
                'type' => 'password',
                'category_id' => $personal->id,
                'name' => 'GitHub',
                'password_website_url' => 'https://github.com',
                'password_username' => 'hestia@gmail.com',
                'password_password' => 'gh_p@ssw0rd!2024',
                'notes' => null,
                'is_favorite' => true,
            ],
            [
                'uid' => 'pw-twitter',
                'type' => 'password',
                'category_id' => $personal->id,
                'name' => 'Twitter / X',
                'password_website_url' => 'https://x.com',
                'password_username' => 'hestia',
                'password_password' => 'twitterP@ss99!',
                'notes' => null,
                'is_favorite' => false,
            ],
            [
                'uid' => 'pw-netflix',
                'type' => 'password',
                'category_id' => $personal->id,
                'name' => 'Netflix',
                'password_website_url' => 'https://netflix.com',
                'password_username' => 'hestia@gmail.com',
                'password_password' => 'N3tfl1x!2024',
                'notes' => 'Family plan',
                'is_favorite' => false,
            ],

            // ======================
            // Personal: Bank Account
            // ======================
            [
                'uid' => 'bank-chase-checking',
                'type' => 'bank_account',
                'category_id' => $personal->id,
                'name' => 'Chase Checking',
                'bank_account_bank_name' => 'JPMorgan Chase',
                'bank_account_account_number' => '000123456789',
                'bank_account_routing_number' => '021000021',
                'bank_account_account_type' => 'Checking',
                'notes' => 'Primary everyday account',
                'is_favorite' => true,
            ],
            [
                'uid' => 'bank-chase-savings',
                'type' => 'bank_account',
                'category_id' => $personal->id,
                'name' => 'Chase Savings',
                'bank_account_bank_name' => 'JPMorgan Chase',
                'bank_account_account_number' => '000987654321',
                'bank_account_routing_number' => '021000021',
                'bank_account_account_type' => 'Savings',
                'notes' => 'Emergency fund',
                'is_favorite' => false,
            ],
            [
                'uid' => 'bank-wise',
                'type' => 'bank_account',
                'category_id' => $personal->id,
                'name' => 'Wise USD',
                'bank_account_bank_name' => 'Wise',
                'bank_account_account_number' => '8312049571',
                'bank_account_routing_number' => '026073150',
                'bank_account_account_type' => 'Checking',
                'notes' => 'Used for international transfers',
                'is_favorite' => false,
            ],

            // =====================
            // Personal: Credit Card
            // =====================
            [
                'uid' => 'cc-chase-sapphire',
                'type' => 'credit_card',
                'category_id' => $personal->id,
                'name' => 'Chase Sapphire Preferred',
                'credit_card_cardholder_name' => 'Hestia User',
                'credit_card_number' => '4111111111111111',
                'credit_card_expiry_month' => '08',
                'credit_card_expiry_year' => '2027',
                'credit_card_cvv' => '452',
                'credit_card_billing_address' => '123 Main St, Brooklyn, NY 11201',
                'notes' => null,
                'is_favorite' => true,
            ],
            [
                'uid' => 'cc-amex-gold',
                'type' => 'credit_card',
                'category_id' => $personal->id,
                'name' => 'Amex Gold',
                'credit_card_cardholder_name' => 'Hestia User',
                'credit_card_number' => '378282246310005',
                'credit_card_expiry_month' => '03',
                'credit_card_expiry_year' => '2026',
                'credit_card_cvv' => '7341',
                'credit_card_billing_address' => '123 Main St, Brooklyn, NY 11201',
                'notes' => null,
                'is_favorite' => false,
            ],
            [
                'uid' => 'cc-capital-one',
                'type' => 'credit_card',
                'category_id' => $personal->id,
                'name' => 'Capital One Venture',
                'credit_card_cardholder_name' => 'Hestia User',
                'credit_card_number' => '5500005555555559',
                'credit_card_expiry_month' => '11',
                'credit_card_expiry_year' => '2026',
                'credit_card_cvv' => '319',
                'credit_card_billing_address' => '123 Main St, Brooklyn, NY 11201',
                'notes' => 'Travel rewards card',
                'is_favorite' => false,
            ],

            // ======================
            // Personal: Crypto Wallet
            // ======================
            [
                'uid' => 'crypto-btc-main',
                'type' => 'crypto_wallet',
                'category_id' => $personal->id,
                'name' => 'Bitcoin Main Wallet',
                'crypto_wallet_wallet_address' => '1A1zP1eP5QGefi2DMPTfTL5SLmv7Divf',
                'crypto_wallet_seed_phrase' => 'witch collapse practice feed shame open despair creek road again ice least',
                'crypto_wallet_private_key' => '5HueCGU8rMjxECyDialwujzZZ2HyDsZPqXkFLVRQMpEzm4',
                'notes' => 'Long term hold',
                'is_favorite' => true,
            ],
            [
                'uid' => 'crypto-eth-main',
                'type' => 'crypto_wallet',
                'category_id' => $personal->id,
                'name' => 'Ethereum Main Wallet',
                'crypto_wallet_wallet_address' => '0x71C7656EC7ab88b098defB751B7401B5f6d8976F',
                'crypto_wallet_seed_phrase' => 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about',
                'crypto_wallet_private_key' => '0x4c0883a69102937d6231471b5dbb6e538eba2ef9',
                'notes' => null,
                'is_favorite' => false,
            ],
            [
                'uid' => 'crypto-sol-main',
                'type' => 'crypto_wallet',
                'category_id' => $personal->id,
                'name' => 'Solana Wallet',
                'crypto_wallet_wallet_address' => 'HN7cABqLq46Es1jh92dQQisAq662SmxELLLsHHe4YWrH',
                'crypto_wallet_seed_phrase' => 'legal winner thank year wave sausage worth useful legal winner thank yellow',
                'crypto_wallet_private_key' => '5K1jbv5CmPPDRMhXzS5k5FhH4XeQFJkSFfcCv7HYtEeR2',
                'notes' => null,
                'is_favorite' => false,
            ],

            // =======================
            // Personal: Recovery Codes
            // =======================
            [
                'uid' => 'rc-github',
                'type' => 'recovery_codes',
                'category_id' => $personal->id,
                'name' => 'GitHub Recovery Codes',
                'recovery_codes_codes' => "94f2d-3a1bc\n72e8f-1c4da\n38b1a-9e2fc\n56d4c-7f3ab\n21a9e-4b8dc\n83f1c-2d5ea\n67c3b-8a1fd\n45e2a-6c9fb",
                'notes' => null,
                'is_favorite' => false,
            ],
            [
                'uid' => 'rc-google',
                'type' => 'recovery_codes',
                'category_id' => $personal->id,
                'name' => 'Google Recovery Codes',
                'recovery_codes_codes' => "1234 5678\n2345 6789\n3456 7890\n4567 8901\n5678 9012\n6789 0123\n7890 1234\n8901 2345",
                'notes' => null,
                'is_favorite' => false,
            ],
            [
                'uid' => 'rc-aws',
                'type' => 'recovery_codes',
                'category_id' => $personal->id,
                'name' => 'AWS MFA Recovery',
                'recovery_codes_codes' => "ABCD-1234-EFGH\nIJKL-5678-MNOP\nQRST-9012-UVWX\nYZAB-3456-CDEF",
                'notes' => 'Root account MFA',
                'is_favorite' => false,
            ],

            // ====================
            // Development: API Key
            // ====================
            [
                'uid' => 'api-openai',
                'type' => 'api_key',
                'category_id' => $personal->id,
                'name' => 'OpenAI',
                'api_key_key' => 'sk-proj-abc123def456ghi789jkl012mno345pqr678stu901vwx',
                'api_key_url' => 'https://api.openai.com',
                'notes' => null,
                'is_favorite' => true,
            ],
            [
                'uid' => 'api-stripe',
                'type' => 'api_key',
                'category_id' => $personal->id,
                'name' => 'Stripe',
                'api_key_key' => 'sk_live_51NxYzABCDefGhIjKlMnOpQrStUvWxYz1234567890abcdef',
                'api_key_url' => 'https://api.stripe.com',
                'notes' => 'Live mode key',
                'is_favorite' => false,
            ],
            [
                'uid' => 'api-anthropic',
                'type' => 'api_key',
                'category_id' => $personal->id,
                'name' => 'Anthropic',
                'api_key_key' => 'sk-ant-api03-abc123xyz456def789ghi012jkl345mno678pqr901stu',
                'api_key_url' => 'https://api.anthropic.com',
                'notes' => null,
                'is_favorite' => true,
            ],

            // ===================
            // Development: SSH Key
            // ===================
            [
                'uid' => 'ssh-personal-vps',
                'type' => 'ssh_key',
                'category_id' => $personal->id,
                'name' => 'Personal VPS',
                'ssh_key_public_key' => 'ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABgQC3vD hestia@personal',
                'ssh_key_private_key' => "-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQAAAAAAAAABAAAAMwAAAAtzc2gtZW\nQyNTUxOQAAACBY+fake+private+key+data+here+for+seeding+purposes+only==\n-----END OPENSSH PRIVATE KEY-----",
                'notes' => '167.99.12.34 — Ubuntu 22.04 VPS',
                'is_favorite' => true,
            ],
            [
                'uid' => 'ssh-github',
                'type' => 'ssh_key',
                'category_id' => $personal->id,
                'name' => 'GitHub',
                'ssh_key_public_key' => 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIFakeKeyDataHereForSeedingPurposesOnly hestia@github',
                'ssh_key_private_key' => "-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQAAAAAAAAABAAAAMwAAAAtzc2gtZW\nQyNTUxOQAAACBfakeprivatekeydatahereforseedingpurposesonly==\n-----END OPENSSH PRIVATE KEY-----",
                'notes' => 'Used for all GitHub repos',
                'is_favorite' => false,
            ],
            [
                'uid' => 'ssh-hestia-server',
                'type' => 'ssh_key',
                'category_id' => $personal->id,
                'name' => 'Hestia Server',
                'ssh_key_public_key' => 'ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABgQDfakekey hestia@hestia',
                'ssh_key_private_key' => "-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQAAAAAAAAABAAAAMwAAAAtzc2gtZW\nQyNTUxOQAAACD+fake+hestia+private+key+data+for+seeding+only==\n-----END OPENSSH PRIVATE KEY-----",
                'notes' => '192.168.1.100 — local server',
                'is_favorite' => false,
            ],

            // ==============================
            // Development: Database Credential
            // ==============================
            [
                'uid' => 'db-hestia-local',
                'type' => 'database_credential',
                'category_id' => $personal->id,
                'name' => 'Hestia Local',
                'database_credential_host' => '127.0.0.1',
                'database_credential_port' => '3306',
                'database_credential_database_name' => 'hestia',
                'database_credential_user' => 'root',
                'database_credential_password' => 'root',
                'notes' => 'Local development database',
                'is_favorite' => true,
            ],
            [
                'uid' => 'db-hestia-prod',
                'type' => 'database_credential',
                'category_id' => $personal->id,
                'name' => 'Hestia Production',
                'database_credential_host' => 'db.myserver.com',
                'database_credential_port' => '3306',
                'database_credential_database_name' => 'hestia_prod',
                'database_credential_user' => 'hestia_user',
                'database_credential_password' => 'Pr0d!DB#2024secure',
                'notes' => null,
                'is_favorite' => false,
            ],
            [
                'uid' => 'db-redis-local',
                'type' => 'database_credential',
                'category_id' => $personal->id,
                'name' => 'Redis Local',
                'database_credential_host' => '127.0.0.1',
                'database_credential_port' => '6379',
                'database_credential_database_name' => '0',
                'database_credential_user' => null,
                'database_credential_password' => null,
                'notes' => 'No auth on local Redis',
                'is_favorite' => false,
            ],

            // ====================
            // Development: License Key
            // ====================
            [
                'uid' => 'lic-phpstorm',
                'type' => 'license_key',
                'category_id' => $personal->id,
                'name' => 'PhpStorm',
                'license_key_owner_email' => 'hestia@gmail.com',
                'license_key_file' => null,
                'notes' => 'Annual subscription',
                'is_favorite' => true,
            ],
            [
                'uid' => 'lic-affinity-photo',
                'type' => 'license_key',
                'category_id' => $personal->id,
                'name' => 'Affinity Photo 2',
                'license_key_owner_email' => 'hestia@gmail.com',
                'license_key_file' => null,
                'notes' => 'Perpetual license',
                'is_favorite' => false,
            ],
            [
                'uid' => 'lic-windows-11',
                'type' => 'license_key',
                'category_id' => $personal->id,
                'name' => 'Windows 11 Pro',
                'license_key_owner_email' => 'hestia@gmail.com',
                'license_key_file' => null,
                'notes' => 'OEM license',
                'is_favorite' => false,
            ],
        ];

        foreach ($keys as $key) {
            Key::create($key);
        }
    }
}
