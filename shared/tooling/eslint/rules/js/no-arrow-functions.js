export default {
    meta: {
        type: 'suggestion',
        docs: {description: 'Disallow arrow functions.'},
        schema: [],
        messages: {
            forbidden: 'Use an ordinary function instead of an arrow function. Preserve its return value and any captured lexical bindings.',
        },
    },

    create(context) {
        return {
            ArrowFunctionExpression(node) {
                context.report({node, messageId: 'forbidden'});
            },
        };
    },
};
