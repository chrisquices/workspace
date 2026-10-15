const functionTypes = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression']);

export default {
    meta: {
        type: 'suggestion',
        docs: {description: 'Require explicit key/value properties in object literals returned by getState.'},
        fixable: 'code',
        schema: [],
        messages: {
            explicit: 'Use an explicit key/value property for "{{name}}" in the state returned by getState().',
        },
    },

    create(context) {
        function validateData(node) {
            if (!node) return;

            if (node.type === 'ObjectExpression') {
                for (const property of node.properties) {
                    if (property.type !== 'Property') continue;

                    if (property.shorthand && property.value.type === 'Identifier') {
                        context.report({
                            node: property,
                            messageId: 'explicit',
                            data: {name: property.value.name},
                            fix(fixer) {
                                const name = context.sourceCode.getText(property.key);
                                // A literal __proto__: value would change the object's prototype.
                                if (property.value.name === '__proto__') {
                                    return fixer.replaceText(property.key, `["__proto__"]: ${name}`);
                                }
                                return fixer.insertTextAfter(property.key, `: ${name}`);
                            },
                        });
                    }
                    validateData(property.value);
                }
            } else if (node.type === 'ArrayExpression') {
                for (const element of node.elements) validateData(element);
            } else if (node.type === 'ConditionalExpression') {
                validateData(node.consequent);
                validateData(node.alternate);
            } else if (node.type === 'LogicalExpression') {
                validateData(node.left);
                validateData(node.right);
            } else if (['TSAsExpression', 'TSTypeAssertion', 'TSSatisfiesExpression', 'TSNonNullExpression'].includes(node.type)) {
                validateData(node.expression);
            }
        }

        return {
            ReturnStatement(node) {
                let owner = node.parent;
                while (owner && !functionTypes.has(owner.type)) owner = owner.parent;
                if (owner?.id?.name !== 'getState') return;

                validateData(node.argument);
            },
        };
    },
};
