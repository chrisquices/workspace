// T012: Unconstrained type parameters already accept any type.
// Detection follows @typescript-eslint/no-unnecessary-type-constraint.
// Keep correction manual so generic-arrow disambiguation and comments survive.
// Upstream MIT notices: ../../UPSTREAM-LICENSES.md.

export default {
    meta: {
        type: "suggestion",
        docs: { description: "Ban any and unknown constraints on generic type parameters." },
        schema: [],
        messages: {
            constraint: "Remove the unnecessary extends {{constraint}} constraint from {{name}}. Preserve comments and defaults, including any trailing comma needed to parse a generic arrow function.",
        },
    },

    create(context) {
        return {
            "TSTypeParameter[constraint]"(node) {
                const constraint = node.constraint.type === "TSAnyKeyword" ? "any"
                    : node.constraint.type === "TSUnknownKeyword" ? "unknown" : null;

                if (!constraint) return;

                context.report({
                    node: node,
                    messageId: "constraint",
                    data: { name: node.name.name, constraint: constraint },
                });
            },
        };
    },
};
