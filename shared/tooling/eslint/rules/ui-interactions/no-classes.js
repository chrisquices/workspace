export default {
    meta: {
        type: 'suggestion',
        docs: {description: 'Disallow classes in UI interaction engine code.'},
        schema: [],
        messages: {
            forbidden: 'Use functions instead of classes in engine code.',
        },
    },

    create(context) {
        function reportClass(node) {
            context.report({node, messageId: 'forbidden'});
        }

        return {
            ClassDeclaration: reportClass,
            ClassExpression: reportClass,
        };
    },
};
