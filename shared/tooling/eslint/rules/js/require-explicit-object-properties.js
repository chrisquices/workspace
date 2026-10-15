export default {
    meta: {
        type: 'suggestion',
        docs: {description: 'Require explicit key/value mappings instead of shorthand properties in object literals.'},
        fixable: 'code',
        schema: [],
        messages: {
            explicit: 'Use an explicit property mapping: {{name}}: {{name}}.',
        },
    },

    create(context) {
        return {
            ObjectExpression(node) {
                for (const property of node.properties) {
                    if (property.type !== 'Property' || !property.shorthand || property.value.type !== 'Identifier') continue;

                    const name = context.sourceCode.getText(property.key);
                    context.report({
                        node: property,
                        messageId: 'explicit',
                        data: {name},
                        fix(fixer) {
                            // __proto__: value changes the prototype; a computed key preserves an own property.
                            if (property.key.name === '__proto__') {
                                return fixer.replaceText(property.key, `["__proto__"]: ${name}`);
                            }
                            return fixer.insertTextAfter(property.key, `: ${name}`);
                        },
                    });
                }
            },
        };
    },
};
