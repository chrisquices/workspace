
// JavaScriptCore calls the function returned by this assignment.
globalThis.resolveBounds = async function ({ document, values }) {
    try {
        const group = document.options.find(function (item) { return (item["when-operation"] === values.operation); });
        const fields = [...document.options.filter(function (item) { return (item.name); }), ...group.options];

        for (const field of fields) field.value = values[field.name];

        for (const field of group.options) {
            for (const bound of ["minimum", "maximum"]) {
                const source = field[bound]?.["!jsonata"];

                if (source === undefined) continue;

                const expression = jsonata(source, {
                    timeout: 1000,
                    stack: 256,
                    sequence: 100000,
                });
                const value = await expression.evaluate(document);

                if (!Number.isFinite(value)) {
                    throw new Error("Invalid " + bound + " for --" + field.name);
                }

                field[bound] = value;
            }
        }

        globalThis.response = JSON.stringify({
            results: group.options,
        });
    } catch (error) {
        globalThis.response = JSON.stringify({
            error: error.message,
        });
    }
};
