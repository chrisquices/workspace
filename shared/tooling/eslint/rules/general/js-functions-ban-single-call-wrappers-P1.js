import { unwrapExpression } from '#eslint/rules/shared/import-bindings.js';

export default {
    meta: {
        type: 'suggestion',
        docs: {
            description: 'Disallow function declarations and variable-assigned functions whose only operation is a function call, including returned and awaited calls. Guide agents to remove wrappers and update callers while preserving behavior. Run in pass 2.',
        },
        schema: [],
        messages: {
            wrapper: 'This function only wraps another function call. Replace its uses with the underlying call and remove the wrapper. Preserve argument expressions and evaluation order, captured values, this binding, return or discard behavior, and async or generator behavior. Update callback references and exported callers together.',
        },
    },

    create(context) {
        function check(node) {
            let declaration = node;

            while (declaration.parent && unwrapExpression(declaration.parent) === node) {
                declaration = declaration.parent;
            }

            if (node.type !== 'FunctionDeclaration' && declaration.parent?.type !== 'VariableDeclarator') {
                return;
            }

            let expression = node.body;

            if (expression?.type === 'BlockStatement') {
                if (expression.body.length !== 1) {
                    return;
                }

                const statement = expression.body[0];

                if (statement.type === 'ExpressionStatement') {
                    expression = statement.expression;
                } else if (statement.type === 'ReturnStatement') {
                    expression = statement.argument;
                } else {
                    return;
                }
            }

            expression = unwrapExpression(expression);

            if (expression?.type === 'AwaitExpression') {
                expression = unwrapExpression(expression.argument);
            }

            if (expression?.type === 'CallExpression') {
                context.report({ node: node, messageId: 'wrapper' });
            }
        }

        return {
            FunctionDeclaration: check,
            FunctionExpression: check,
            ArrowFunctionExpression: check,
        };
    },
};
