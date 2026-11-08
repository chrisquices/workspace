export default {
    meta: {
        type: 'suggestion',
        docs: {description: 'Disallow functions whose only operation is a function call.'},
        schema: [],
        messages: {
            wrapper: 'Call the function directly instead of wrapping it in a single-call function; preserve its behavior.',
        },
    },

    create(context) {
        function check(node) {
            if (node.type !== 'FunctionDeclaration' && node.parent.type !== 'VariableDeclarator') return;

            let expression = node.body;

            if (expression.type === 'BlockStatement') {
                if (expression.body.length !== 1) return;

                const statement = expression.body[0];

                if (statement.type === 'ExpressionStatement') expression = statement.expression;
                else if (statement.type === 'ReturnStatement') expression = statement.argument;
                else return;
            }

            if (expression?.type === 'CallExpression') context.report({node, messageId: 'wrapper'});
        }

        return {
            FunctionDeclaration: check,
            FunctionExpression: check,
            ArrowFunctionExpression: check,
        };
    },
};
