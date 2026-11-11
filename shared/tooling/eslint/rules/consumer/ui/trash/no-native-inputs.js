
// Report only: choosing and importing a replacement component requires a manual edit.
export default {
    meta: {
        type: 'suggestion',
        docs: {description: 'Disallow native input elements in Vue templates.'},
        schema: [],
        messages: {
            forbidden: 'Replace native <input> with the appropriate UI kit component, such as <Input>, <Checkbox>, or <RadioGroup>. Preserve its type, value bindings, events, and form behavior, and import the chosen component if needed.',
        },
    },

    create(context) {
        const services = context.sourceCode.parserServices;

        if (!services.defineTemplateBodyVisitor) return {};

        return services.defineTemplateBodyVisitor({
            VElement(node) {
                if (node.rawName !== 'input') return;

                context.report({
                    loc: node.startTag.loc,
                    messageId: 'forbidden',
                });
            },
        });
    },
};
