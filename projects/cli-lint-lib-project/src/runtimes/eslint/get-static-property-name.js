
// Headless rules recognize dot access and literal keys, including numeric indices.
export function getLiteralMemberName(node) {
    if (node?.type !== "MemberExpression") return null;
    if (!node.computed) return node.property.name;

    return node.property.type === "Literal" ? node.property.value : null;
}

export function getStaticPropertyName(node) {
    const key = ["MemberExpression", "JSXMemberExpression"].includes(node.type) ? node.property : node.key;

    if (!node.computed && ["Identifier", "JSXIdentifier"].includes(key?.type)) {
        return key.name;
    }

    if (key?.type === "Literal" && typeof key.value === "string") {
        return key.value;
    }

    if (key?.type === "TemplateLiteral" && key.expressions.length === 0) {
        return key.quasis[0].value.cooked;
    }

    return null;
}
