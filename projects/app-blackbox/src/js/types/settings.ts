export type SettingValue = string | boolean;

export interface StoredSetting<T extends SettingValue> {
    value: T
    ready: boolean
    saving: boolean
    error: string
    get(): Promise<void>
    set(value: unknown): Promise<void>
}

export interface SettingRepository {
    get(key: string): Promise<unknown>
    update(key: string, value: SettingValue): Promise<unknown>
}

export type BooleanSettingOptions = {
    key: string
    defaultValue: boolean
    errorMessage: string
};

export type BooleanSetting = {
    value: boolean
    get(): Promise<void>
    set(value: unknown): Promise<void>
};

export interface StoredSettingOptions<T extends SettingValue> {
    key: string
    defaultValue: T
}

export interface SettingChange {
    newValue?: unknown
}
