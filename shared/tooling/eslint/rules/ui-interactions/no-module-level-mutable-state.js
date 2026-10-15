export default {
    meta: {
        type: 'suggestion',
        docs: {description: 'Disallow let and var outside functions in UI interaction engine code.'},
        schema: [],
        messages: {
            forbidden: 'Move mutable state inside the engine function. Do not declare {{kind}} outside functions.',
        },
    },

    create(context) {
        return {
            VariableDeclaration(node) {
                if (node.kind !== 'let' && node.kind !== 'var') return;

                for (let parent = node.parent; parent; parent = parent.parent) {
                    if (['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'].includes(parent.type)) return;
                }

                context.report({node, messageId: 'forbidden', data: {kind: node.kind}});
            },
        };
    },
};
