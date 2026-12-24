// @description Keep mutable state inside functions in headless modules.
export default {
    meta: {
        type: "suggestion",
        description: "Keep mutable state inside functions in headless modules.",
        schema: [],
        messages: {
            forbidden: "Move mutable state inside the factory. Do not declare {{kind}} outside functions.",
        },
    },

    create(context) {
        return {
            VariableDeclaration(node) {
                if (node.kind !== "let" && node.kind !== "var") {
                    return;
                }

                for (let parent = node.parent; parent; parent = parent.parent) {
                    if (["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression"].includes(parent.type)) {
                        return;
                    }
                }

                context.report({
                    node: node,
                    messageId: "forbidden",
                    data: {
                        kind: node.kind,
                    },
                });
            },
        };
    },
};
