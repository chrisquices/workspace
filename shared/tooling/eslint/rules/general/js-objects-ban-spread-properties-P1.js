// Object literals must name their properties explicitly instead of merging
// another object's properties through spread syntax. This applies equally to
// calls and variables, including Vue template expressions. Array/argument spreads
// and destructuring rest are outside this rule. Nesting changes access paths,
// while explicit flattening can affect getters and evaluation order, so fixes
// require a manual decision rather than an automatic rewrite.

export default {
    meta: {
        type: 'suggestion',
        docs: { description: 'Ban spread properties in object literals in favor of explicitly named properties.' },
        schema: [],
        messages: {
            spread: 'Replace this object spread with an explicitly named property, or write individual key/value mappings when flattening is required. Update affected access paths if nesting the value. Preserve evaluation order, getter behavior, and property precedence; evaluate the source once when necessary.',
        },
    },

    create(context) {
        const visitor = {
            ObjectExpression(node) {
                for (const property of node.properties) {
                    if (property.type !== 'SpreadElement') continue;

                    context.report({
                        node: property,
                        messageId: 'spread',
                    });
                }
            },
        };

        return context.sourceCode.parserServices.defineTemplateBodyVisitor?.(visitor, visitor) ?? visitor;
    },
};
