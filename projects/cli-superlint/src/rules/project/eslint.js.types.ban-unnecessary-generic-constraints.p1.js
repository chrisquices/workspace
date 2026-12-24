// @description Do not constrain generic type parameters with extends any or extends unknown.
// Unconstrained type parameters already accept any type.
// Keep correction manual so generic-arrow disambiguation and comments survive.

export default {
    meta: {
        type: "suggestion",
        description: "Do not constrain generic type parameters with extends any or extends unknown.",
        schema: [],
        messages: {
            constraint: "Remove the unnecessary extends {{constraint}} constraint from {{name}}. Preserve comments and defaults, including any trailing comma needed to parse a generic arrow function.",
        },
    },

    create(context) {
        return {
            'TSTypeParameter[constraint]'(node) {
                const type = node.constraint.type;

                if (type !== "TSAnyKeyword" && type !== "TSUnknownKeyword") {
                    return;
                }

                context.report({
                    node: node,
                    messageId: "constraint",
                    data: {
                        name: node.name.name,
                        constraint: type === "TSAnyKeyword" ? "any" : "unknown",
                    },
                });
            },
        };
    },
};
