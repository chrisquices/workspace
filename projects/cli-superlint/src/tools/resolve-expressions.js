
// A request carries document data, tagged value paths, and any inputs still to be bound.
// Keep expression source out of executable JavaScript.
async function resolveDocument({ document, tags, pending, inputs }) {
    const root = {
        document: document,
    };
    const slots = new Map();
    const deferred = new Set();
    const results = [];
    const limits = {
        timeout: 1000,
        stack: 256,
        sequence: 100000,
    };

    function slot(path) {
        let parent = root;
        let key = "document";

        for (const part of path) {
            parent = parent[key];
            key = part;
        }

        return {
            parent: parent,
            key: key,
        };
    }

    function intercept(path, token, enumerable) {
        const { parent, key } = slot(path);

        Object.defineProperty(parent, key, {
            configurable: true,
            enumerable: enumerable,

            get() { throw token; },
        });

        return function (value) {
            return (Object.defineProperty(parent, key, {
                value: value,
                enumerable: enumerable,
                configurable: true,
            }));
        };
    }

    function jsonValue(key, value) {
        if (typeof value === "number" && (!Number.isFinite(value)
            || (Number.isInteger(value) && !Number.isSafeInteger(value)))) {
            throw new Error("Result is outside the safe numeric range");
        }

        if (value === undefined || typeof value === "function"
            || value?._jsonata_function === true || value?._jsonata_lambda === true) {
            throw new Error("Expected a JSON value");
        }

        return value;
    }

    for (const [path, value] of inputs) {
        const { parent, key } = slot(path);

        Object.defineProperty(parent, key, {
            value: value,
            enumerable: true,
        });
    }

    for (const path of pending) {
        const token = new Error("Unbound input");

        deferred.add(token);
        intercept(path, token, false);
    }

    for (const { path, source, active } of tags) {
        const location = "$" + path
            .map(function (part) { return (typeof part === "number" ? "[" + part + "]" : "." + part); })
            .join("");
        let expression;

        try {
            expression = jsonata(source, limits);
        } catch (error) {
            throw new Error(location + "  " + error.message);
        }
        const token = new Error("Unresolved value");

        slots.set(token, {
            path: path,
            expression: expression,
            location: location,
            active: active,
            set: intercept(path, token, true),
        });
    }

    async function resolve(token) {
        const item = slots.get(token);

        if (item.started) {
            throw new Error(item.location + "  Circular !jsonata reference");
        }

        item.started = true;

        for (;;) {
            try {
                const value = await item.expression.evaluate(item.path.length ? root.document : null);

                if (value === undefined) {
                    throw new Error("Expression matched no value");
                }

                const result = JSON.parse(JSON.stringify(value, jsonValue));

                item.set(result);
                results.push([item.path, result]);

                return;
            } catch (error) {

                // A getter can suspend this expression until another tagged value is ready.
                if (slots.has(error) && !deferred.has(error)) {
                    await resolve(error);
                }

                if (deferred.has(error)) {
                    deferred.add(token);

                    return;
                }

                if (!slots.has(error)) {
                    throw new Error(item.location + "  " + (error.message || error));
                }
            }
        }
    }

    for (const [token, item] of slots) {
        if (item.active && !item.started) {
            await resolve(token);
        }
    }

    return results;
}

async function resolveContract(request) {
    const { document, values } = request;
    const tags = [], inputs = [], pending = [];

    function visit(item, path, active) {
        if (!item || typeof item !== "object") return;

        if (Object.hasOwn(item, "!jsonata")) {
            tags.push({
                path: path,
                source: item["!jsonata"],
                active: active,
            });

            return;
        }

        if (item["when-operation"] && values.operation && values.operation !== item["when-operation"]) {
            active = false;
        }

        if (item.name && path.at(-2) === "options") {
            const slot = [...path, "value"];

            if (active && Object.hasOwn(values, item.name)) {
                inputs.push([slot, values[item.name]]);
            } else {
                pending.push(slot);
            }
        }

        for (const key of Object.keys(item)) {
            visit(item[key], [...path, Array.isArray(item) ? Number(key) : key], active);
        }
    }

    visit(document, [], true);

    const result = structuredCloneForContract(document);

    for (const [path, value] of await resolveDocument({
        document: document,
        tags: tags,
        pending: pending,
        inputs: inputs,
    })) {
        let target = result;

        for (const part of path.slice(0, -1)) target = target[part];

        target[path.at(-1)] = value;
    }

    return result;
}

function structuredCloneForContract(document) {
    return JSON.parse(JSON.stringify(document));
}

globalThis.resolveContract = resolveContract;
