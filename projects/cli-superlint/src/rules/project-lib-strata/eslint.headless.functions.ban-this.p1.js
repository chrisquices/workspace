// @description Use local variables instead of this in headless code.
export default {
    meta: {
        type: "suggestion",
        description: "Use local variables instead of this in headless code.",
        schema: [],
        messages: {
            forbidden: "Use local variables instead of `this` in headless code.",
        },
    },

    create(context) {
        return {
            ThisExpression(node) {
                context.report({
                    node: node,
                    messageId: "forbidden",
                });
            },
        };
    },
};
