export interface ReactiveConfigOptions<T extends object> {
    values: T;
    apply: (key: keyof T, value: unknown, path: readonly string[]) => void;
    getRevision: () => number;
    getPending?: (key: Extract<keyof T, string>) => {value: unknown} | undefined;
    cleanups: Array<() => void>;
}

export interface ConfigUpdate<TKey extends string = string> {
    key: TKey;
    value: unknown;
    path: readonly string[];
}

export interface ConfigUpdaterOptions<TKey extends string = string> {
    validate: (update: ConfigUpdate<TKey>) => boolean | void;
    apply: (update: ConfigUpdate<TKey>) => void;
    getGroup?: (key: TKey) => string | undefined;
    reportFailure: (update: ConfigUpdate<TKey>, error: unknown) => void;
    cleanups: Array<() => void>;
}
