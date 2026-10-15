export default {
    meta: {
        type: 'suggestion',
        docs: {description: 'Disallow `this` expressions in UI interaction engine code.'},
        schema: [],
        messages: {
            forbidden: 'Use local variables instead of `this` in engine code.',
        },
    },

    create(context) {
        return {
            ThisExpression(node) {
                context.report({node, messageId: 'forbidden'});
            },
        };
    },
};
