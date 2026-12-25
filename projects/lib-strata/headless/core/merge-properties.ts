
// Define own data properties so dynamic names such as "__proto__" never invoke inherited setters.
export function createMergedProperties<A extends object>(first: A): A;

export function createMergedProperties<A extends object, B extends object>(first: A, second: B): A & B;

export function createMergedProperties<A extends object, B extends object, C extends object>(first: A, second: B, last: C): Omit<A, keyof C> & Omit<B, keyof C> & C;

export function createMergedProperties(...sources: object[]): object {
    const result = {};

    for (const source of sources) {
        for (const key of Reflect.ownKeys(source)) {
            if (!Object.prototype.propertyIsEnumerable.call(source, key)) {
                continue;
            }

            Object.defineProperty(result, key, {
                value: Reflect.get(source, key),
                enumerable: true,
                writable: true,
                configurable: true,
            });
        }
    }

    return result;
}
