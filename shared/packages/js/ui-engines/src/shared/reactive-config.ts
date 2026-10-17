import type {ReactiveConfigOptions} from 'workspace-packages/ui-engines/shared/types';

export function createReactiveConfig<T extends object>(options: ReactiveConfigOptions<T>): T {
    const views = new Map<string, object>();
    const sources = new WeakMap<object, readonly string[]>();
    const mutators = new Set(['copyWithin', 'fill', 'pop', 'push', 'reverse', 'shift', 'sort', 'splice', 'unshift']);

    function isContainer(value: unknown): value is Record<string, unknown> {
        if (!value || typeof value !== 'object') return false;
        const prototype = Object.getPrototypeOf(value);
        return Array.isArray(value) || prototype === Object.prototype || prototype === null;
    }

    function getValue(path: readonly string[]): unknown {
        let value: unknown = options.values;
        for (let index = 0; index < path.length; index++) {
            const key = path[index];
            if (!isContainer(value)) return undefined;
            const pending = index === 0 ? options.getPending?.(key as Extract<keyof T, string>) : undefined;
            value = pending ? pending.value : Reflect.get(value, key);
        }
        return value;
    }

    function getCopy(value: unknown, seen = new WeakMap<object, object>()): unknown {
        if (value && typeof value === 'object' && sources.has(value)) {
            value = getValue(sources.get(value)!);
        }

        if (!isContainer(value)) return value;
        const existing = seen.get(value);
        if (existing) return existing;
        const copy: Record<string, unknown> = Array.isArray(value) ? [] as unknown as Record<string, unknown> : Object.create(Object.getPrototypeOf(value));
        seen.set(value, copy);
        for (const key of Object.keys(value)) {
            Object.defineProperty(copy, key, {value: getCopy(value[key], seen), enumerable: true, configurable: true, writable: true});
        }
        if (Array.isArray(value)) copy.length = value.length;
        return copy;
    }

    function applyValue(path: readonly string[], value: unknown, remove = false) {
        const revision = options.getRevision();
        const key = path[0];

        if (!key || !Object.hasOwn(options.values, key)) {
            throw new TypeError(`Unknown reactive configuration property '${key}'.`);
        }

        if (path.length === 1) {
            if (remove) {
                throw new TypeError(`Reactive configuration properties cannot be deleted.`);
            }

            const next = getCopy(value);
            validateRevision(revision);
            options.apply(key as keyof T, next, path);
            return;
        }

        const next = getCopy(getValue([key]));
        let parent = next;
        for (const name of path.slice(1, -1)) {
            if (!isContainer(parent)) {
                throw new TypeError(`The reactive configuration path is no longer available.`);
            }

            parent = Reflect.get(parent, name);
        }

        if (!isContainer(parent)) {
            throw new TypeError(`The reactive configuration path is no longer available.`);
        }

        if (remove) Reflect.deleteProperty(parent, path.at(-1)!);
        else if (Array.isArray(parent) && path.at(-1) === 'length') Reflect.set(parent, 'length', value);
        else Object.defineProperty(parent, path.at(-1)!, {value: getCopy(value), enumerable: true, configurable: true, writable: true});

        validateRevision(revision);
        options.apply(key as keyof T, next, path);
    }

    function validateRevision(revision: number) {
        if (revision !== options.getRevision()) {
            throw new TypeError(`Configuration changed during the update.`);
        }
    }

    function createView(path: readonly string[], array: boolean): object {
        const id = JSON.stringify([array, path]);
        const existing = views.get(id);
        if (existing) return existing;
        const target = array ? [] : {};
        const view: object = new Proxy(target, {
            get(_target, key) {
                const current = getValue(path);
                if (!isContainer(current)) return undefined;

                if (Array.isArray(current) && typeof key === 'string' && mutators.has(key)) {
                    return function (...args: unknown[]) {
                        const revision = options.getRevision();
                        const copy = getCopy(getValue(path));

                        if (!Array.isArray(copy)) {
                            throw new TypeError(`The reactive configuration array is no longer available.`);
                        }

                        const method = Reflect.get(Array.prototype, key);
                        const result = Reflect.apply(method, copy, args.map(function (argument) {return getCopy(argument);}));
                        validateRevision(revision);
                        applyValue(path, copy);
                        return result === copy ? view : result;
                    };
                }

                const pending = path.length === 0 && typeof key === 'string'
                    ? options.getPending?.(key as Extract<keyof T, string>)
                    : undefined;
                const value = pending ? pending.value : Reflect.get(current, key);
                return typeof key === 'string' && isContainer(value)
                    ? createView([...path, key], Array.isArray(value))
                    : value;
            },
            set(_target, key, value) {
                if (typeof key !== 'string') {
                    throw new TypeError(`Reactive configuration keys must be strings.`);
                }

                applyValue([...path, key], value);
                return true;
            },
            deleteProperty(_target, key) {
                if (typeof key !== 'string') {
                    throw new TypeError(`Reactive configuration keys must be strings.`);
                }

                applyValue([...path, key], undefined, true);
                return true;
            },
            ownKeys() {
                const current = getValue(path);
                return isContainer(current) ? Reflect.ownKeys(current) : Reflect.ownKeys(target);
            },
            has(_target, key) {
                const current = getValue(path);
                return isContainer(current) && Reflect.has(current, key);
            },
            getOwnPropertyDescriptor(_target, key): PropertyDescriptor | undefined {
                const current = getValue(path);

                if (!isContainer(current) || !Object.hasOwn(current, key)) {
                    return Reflect.getOwnPropertyDescriptor(target, key);
                }

                return {configurable: key !== 'length' || !array, enumerable: key !== 'length' || !array, writable: true, value: Reflect.get(view, key)};
            },
            defineProperty() {
                throw new TypeError(`Assign reactive configuration properties directly.`);
            },
            setPrototypeOf() {
                throw new TypeError(`Reactive configuration prototypes cannot be changed.`);
            },
            preventExtensions() {
                throw new TypeError(`Reactive configuration objects cannot be frozen or sealed.`);
            },
        });
        views.set(id, view);
        sources.set(view, path);
        return view;
    }

    options.cleanups.push(function () {views.clear();});
    return createView([], false) as T;
}
