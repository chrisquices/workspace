export interface ReactiveConfigOptions<T extends object> {
    values: T;
    apply: (key: keyof T, value: unknown, path: readonly string[]) => void;
    getRevision: () => number;
    cleanups: Array<() => void>;
}
