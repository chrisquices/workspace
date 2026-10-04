export default {
    meta: {
        type: 'layout',
        docs: {description: 'Keep single-line expressions and their Vue interpolation delimiters on the same line.'},
        fixable: 'whitespace',
        schema: [],
        messages: {
            singleLine: 'Keep {{ and }} on the same line as the expression inside them. Preserve the surrounding element layout.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const services = sourceCode.parserServices;

        if (!services.defineTemplateBodyVisitor) return {};

        const tokens = services.getTemplateBodyTokenStore();

        return services.defineTemplateBodyVisitor({
            VExpressionContainer(node) {
                if (node.parent.type !== 'VElement' || !node.expression
                    || node.loc.start.line === node.loc.end.line) return;

                const text = sourceCode.getText(node);
                if (!text.startsWith('{{') || !text.endsWith('}}')) return;

                const expression = text.slice(2, -2).trim();

                // Only remove padding around an expression; preserve its own layout and comments.
                if (!expression || /[\r\n\u2028\u2029]/u.test(expression)
                    || tokens.getTokens(node, {includeComments: true}).some((token) => ['Line', 'Block', 'HTMLComment'].includes(token.type))) return;

                context.report({
                    node,
                    messageId: 'singleLine',
                    fix: (fixer) => fixer.replaceText(node, `{{ ${expression} }}`),
                });
            },
        });
    },
};
