export type KeyType =
    | 'password'
    | 'bank_account'
    | 'credit_card'
    | 'crypto_wallet'
    | 'recovery_codes'
    | 'api_key'
    | 'ssh_key'
    | 'database_credential'
    | 'license_key';

export interface Key {
    uid: string;
    type: KeyType;
    name: string;
    favicon: string | null;
    // Password
    passwordWebsiteUrl: string | null;
    passwordUsername: string | null;
    passwordPassword: string | null;
    // Bank Account
    bankAccountBankName: string | null;
    bankAccountAccountType: string | null;
    bankAccountAccountNumber: string | null;
    bankAccountRoutingNumber: string | null;
    // Credit Card
    creditCardCardholderName: string | null;
    creditCardNumber: string | null;
    creditCardExpiryMonth: string | null;
    creditCardExpiryYear: string | null;
    creditCardCvv: string | null;
    creditCardBillingAddress: string | null;
    // Crypto Wallet
    cryptoWalletWalletAddress: string | null;
    cryptoWalletSeedPhrase: string | null;
    cryptoWalletPrivateKey: string | null;
    // Recovery Codes
    recoveryCodesCodes: string | null;
    // API Key
    apiKeyUrl: string | null;
    apiKeyKey: string | null;
    // SSH Key
    sshKeyPublicKey: string | null;
    sshKeyPrivateKey: string | null;
    // Database Credential
    databaseCredentialHost: string | null;
    databaseCredentialPort: string | null;
    databaseCredentialDatabaseName: string | null;
    databaseCredentialUser: string | null;
    databaseCredentialPassword: string | null;
    // License Key
    licenseKeyOwnerEmail: string | null;
    licenseKeyFile: string | null;
    // Universal
    notes: string | null;
    isFavorite: boolean;
}
