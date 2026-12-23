import { unwrapExpression } from "#eslint/helpers/unwrap-expression.js";

export function getChainedMethods(node) {
    const methods = [];
    let current = node;

    while (current?.type === "CallExpression") {
        const member = unwrapExpression(current.callee);

        if (member?.type !== "MemberExpression") break;

        methods.push(member);

        current = unwrapExpression(member.object);

        while (current?.type === "MemberExpression") {
            current = unwrapExpression(current.object);
        }
    }

    return methods.length >= 2 ? methods : null;
}
