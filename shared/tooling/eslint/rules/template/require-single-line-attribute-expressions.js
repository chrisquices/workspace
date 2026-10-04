export default {
    meta: {
        type: 'layout',
        docs: {description: 'Keep single-line Vue attribute expressions inside their quotes without newline padding.'},
        fixable: 'whitespace',
        schema: [],
        messages: {
            singleLine: 'Keep the expression and both quotes of {{ attribute }} on one line. Remove newline padding inside the quotes, preserving the expression and surrounding tag layout.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const services = sourceCode.parserServices;

        if (!services.defineTemplateBodyVisitor) return {};

        const tokens = services.getTemplateBodyTokenStore();

        return services.defineTemplateBodyVisitor({
            VAttribute(node) {
                const value = node.value;

                if (!node.directive || !value?.expression || value.loc.start.line === value.loc.end.line) return;

                // Class bindings have their own layout; dynamic names may also resolve to class.
                if (node.key.name.name === 'bind'
                    && (node.key.argument?.type !== 'VIdentifier' || node.key.argument.name === 'class')) return;

                const text = sourceCode.getText(value);
                const quote = text[0];

                if (!['"', "'"].includes(quote) || text.at(-1) !== quote) return;

                const expression = text.slice(1, -1).trim();

                // Preserve comments, multiline literals, and the expression's own line breaks.
                if (!expression || /[\r\n\u2028\u2029]/u.test(expression)
                    || tokens.getTokens(value, {includeComments: true}).some((token) => ['Line', 'Block', 'HTMLComment'].includes(token.type))) return;

                context.report({
                    node: value,
                    messageId: 'singleLine',
                    data: {attribute: sourceCode.getText(node.key)},
                    fix: (fixer) => fixer.replaceText(value, quote + expression + quote),
                });
            },
        });
    },
};
