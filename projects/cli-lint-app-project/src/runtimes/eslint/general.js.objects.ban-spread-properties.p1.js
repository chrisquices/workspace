// @description Use explicit properties except for top-level spreads in argumentless Vue v-bind objects.
// Nested objects, named bindings and script expressions still require explicit properties.

export default {
    meta: {
        type: "suggestion",
        description: "Use explicit properties except for top-level spreads in argumentless Vue v-bind objects.",
        schema: [],
        messages: {
            spread: "Replace the spread with explicit properties. Preserve property precedence, getter behavior, and evaluation order. If the source shape is unknown, ask the developer.",
        },
    },

    create(context) {
        const visitor = {
            ObjectExpression(node) {
                const container = node.parent;
                const attribute = container.parent;

                if (container.type === "VExpressionContainer" && attribute.type === "VAttribute"
                    && attribute.directive && attribute.key.name.name === "bind" && !attribute.key.argument) {
                    return;
                }

                for (const property of node.properties) {
                    if (property.type !== "SpreadElement") {
                        continue;
                    }

                    context.report({
                        node: property,
                        messageId: "spread",
                    });
                }
            },
        };

        return context.sourceCode.parserServices.defineTemplateBodyVisitor?.(visitor, visitor) ?? visitor;
    },
};
