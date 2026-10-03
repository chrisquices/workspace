<?php

namespace App\Http\Requests\Keys;

use Illuminate\Foundation\Http\FormRequest;

class StoreRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'categoryUid' => ['required', 'string', 'exists:categories,uid'],
            'type' => ['required', 'string', 'in:password,bank_account,credit_card,crypto_wallet,recovery_codes,api_key,ssh_key,database_credential,license_key'],
            'name' => ['required', 'string'],

            // Password
            'passwordWebsiteUrl' => ['nullable', 'string'],
            'passwordUsername' => ['nullable', 'string'],
            'passwordPassword' => ['nullable', 'string'],

            // Bank Account
            'bankAccountBankName' => ['nullable', 'string'],
            'bankAccountAccountType' => ['nullable', 'string'],
            'bankAccountAccountNumber' => ['nullable', 'string'],
            'bankAccountRoutingNumber' => ['nullable', 'string'],

            // Credit Card
            'creditCardCardholderName' => ['nullable', 'string'],
            'creditCardNumber' => ['nullable', 'string'],
            'creditCardExpiryMonth' => ['nullable', 'string'],
            'creditCardExpiryYear' => ['nullable', 'string'],
            'creditCardCvv' => ['nullable', 'string'],
            'creditCardBillingAddress' => ['nullable', 'string'],

            // Crypto Wallet
            'cryptoWalletWalletAddress' => ['nullable', 'string'],
            'cryptoWalletSeedPhrase' => ['nullable', 'string'],
            'cryptoWalletPrivateKey' => ['nullable', 'string'],

            // Recovery Codes
            'recoveryCodesCodes' => ['nullable', 'string'],

            // API Key
            'apiKeyUrl' => ['nullable', 'string'],
            'apiKeyKey' => ['nullable', 'string'],

            // SSH Key
            'sshKeyPublicKey' => ['nullable', 'string'],
            'sshKeyPrivateKey' => ['nullable', 'string'],

            // Database Credential
            'databaseCredentialHost' => ['nullable', 'string'],
            'databaseCredentialPort' => ['nullable', 'string'],
            'databaseCredentialDatabaseName' => ['nullable', 'string'],
            'databaseCredentialUser' => ['nullable', 'string'],
            'databaseCredentialPassword' => ['nullable', 'string'],

            // License Key
            'licenseKeyOwnerEmail' => ['nullable', 'string', 'email'],

            'licenseKeyFile' => ['nullable', 'string'],
            // Universal
            'notes' => ['nullable', 'string'],
        ];
    }
}
