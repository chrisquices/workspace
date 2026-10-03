export type ThemeId =
    | 'harmonia'
    | 'harmonia-noir'
    | 'theia'
    | 'theia-noir'
    | 'selene'
    | 'selene-noir'
    | 'asteria'
    | 'asteria-noir';

export type Preferences = {
    secondaryCurrency: {
        code: string;
    } | null;
    theme: ThemeId;
    isExDividendReminderNotificationEnabled: boolean;
    isPaymentReminderNotificationEnabled: boolean;
    isDividendRaiseNotificationEnabled: boolean;
    hasBeenWelcomed: boolean;
};
