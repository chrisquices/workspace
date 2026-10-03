import type { Currency } from './currency';
import type { Preferences, ThemeId } from './preferences';
import type { User } from './user';

export type ThemeOption = {
    id: ThemeId;
    name: string;
};

export type NotificationPreferenceKey =
    | 'isExDividendReminderNotificationEnabled'
    | 'isPaymentReminderNotificationEnabled'
    | 'isDividendRaiseNotificationEnabled';

export type SettingsPageProps = {
    user: User;
    preferences: Preferences;
    secondaryCurrencies: Currency[];
};
