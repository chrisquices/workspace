export function getDestructuredFields(pattern, prefix = []) {
    const fields = [];

    for (const property of pattern.properties) {
        if (property.type !== "Property") {
            fields.push({
                property: property,
                path: prefix,
                value: property,
                defaulted: false,
            });

            continue;
        }

        let name;

        if (property.computed) {
            name = property.key.type === "Literal" ? property.key.value : null;
        } else {
            name = property.key.name ?? property.key.value;
        }

        const path = [...prefix, name];
        const defaulted = property.value.type === "AssignmentPattern";
        const value = defaulted ? property.value.left : property.value;

        if (value.type === "ObjectPattern") {
            fields.push(...getDestructuredFields(value, path));
        } else {
            fields.push({
                property: property,
                path: path,
                value: value,
                defaulted: defaulted,
            });
        }
    }

    return fields;
}
