export default {
    meta: {
        type: 'layout',
        docs: {description: 'Keep opening-tag closing markers on the final attribute or tag-name line.'},
        fixable: 'whitespace',
        schema: [],
        messages: {
            standalone: 'Move {{ marker }} to the end of the preceding attribute or tag-name line on <{{ element }}>; do not put it on its own line.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const services = sourceCode.parserServices;

        if (!services.defineTemplateBodyVisitor) return {};

        const tokens = services.getTemplateBodyTokenStore();

        return services.defineTemplateBodyVisitor({
            VStartTag(node) {
                const closing = tokens.getLastToken(node);

                if (!closing) return;

                const marker = sourceCode.getText(closing);

                if (!['>', '/>'].includes(marker)) return;

                const end = node.attributes.at(-1)?.range[1] ?? node.range[0] + node.parent.rawName.length + 1;
                const gap = sourceCode.text.slice(end, closing.range[0]);

                if (!/^[\t \r\n\f]*$/u.test(gap) || !/[\r\n]/u.test(gap)) return;

                context.report({
                    node: closing,
                    messageId: 'standalone',
                    data: {marker, element: node.parent.rawName},
                    fix: (fixer) => fixer.replaceTextRange([end, closing.range[0]], node.selfClosing ? ' ' : ''),
                });
            },
        });
    },
};
