export default {
    meta: {
        type: 'layout',
        docs: {description: 'Place Inertia Head first in the template with a blank line after it.'},
        fixable: 'whitespace',
        schema: [],
        messages: {
            position: 'Place <Head> directly inside <template> before all other content.',
            spacing: 'Add a blank line immediately after <Head>.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const services = sourceCode.parserServices;
        if (!services.defineTemplateBodyVisitor) return {};

        return services.defineTemplateBodyVisitor({
            VElement(node) {
                if (node.rawName !== 'Head') return;

                const template = sourceCode.ast.templateBody;
                const preceding = template && node.parent === template
                    ? sourceCode.text.slice(template.startTag.range[1], node.range[0]) : null;

                if (preceding === null || preceding.trim()) {
                    context.report({node, messageId: 'position'});
                }

                const following = sourceCode.text.slice(node.range[1]);
                if (/^[\t ]*\r?\n[\t ]*\r?\n/u.test(following)) return;

                const newline = sourceCode.text.includes('\r\n') ? '\r\n' : '\n';
                const lineBreak = following.match(/^[\t ]*(\r?\n)/u);

                context.report({
                    node,
                    messageId: 'spacing',
                    fix: lineBreak ? (fixer) => fixer.insertTextAfterRange([node.range[1], node.range[1] + lineBreak[0].length], newline) : undefined,
                });
            },
        });
    },
};
