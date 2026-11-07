export interface ReactiveConfigOptions<T extends object> {
    values: Partial<T>;
    validate: (update: ConfigUpdate<Extract<keyof T, string>>) => boolean | void;
    canApply?: () => boolean;
    read?: {[K in keyof T]?: () => T[K]};
    apply?: {[K in keyof T]?: (value: T[K], update: ConfigUpdate<Extract<keyof T, string>>) => unknown};
    blocked?: {[K in keyof T]?: () => boolean};
    snapshot?: (value: unknown, path: readonly string[]) => unknown;
    isOpaque?: (value: unknown, path: readonly string[]) => boolean;
    notify: () => void;
    reportFailure?: (update: ConfigUpdate<Extract<keyof T, string>>, error: unknown) => void;
    cleanups: Array<() => void>;
}

export interface ReactiveConfigController<T extends object> {
    readonly config: T;
    sync(): void;
}

export interface ConfigUpdate<TKey extends string = string> {
    key: TKey;
    value: unknown;
    path: readonly string[];

    /** Common ancestor of queued writes; application handlers receive it without changing the validation path. */
    applyPath?: readonly string[];
}

export interface ConfigUpdaterOptions<TKey extends string = string> {
    validate: (update: ConfigUpdate<TKey>) => boolean | void;
    apply: (update: ConfigUpdate<TKey>) => void;
    getGroup?: (key: TKey) => string | undefined;
    reportFailure: (update: ConfigUpdate<TKey>, error: unknown) => void;
    cleanups: Array<() => void>;
}
