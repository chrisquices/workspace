
// Report only: choosing and importing a replacement component requires a manual edit.
export default {
  meta: {
    type: 'suggestion',
    docs: { description: 'forbid native button elements in Vue templates' },
    schema: [],
    messages: { forbidden: 'Replace native <button> with the UI kit\'s <Button>. Preserve its behavior, import Button if needed, and specify type, variant, and size.' },
  },

  create(context) {
    const services = context.sourceCode.parserServices;
    if (!services.defineTemplateBodyVisitor) return {};

    return services.defineTemplateBodyVisitor({
      VElement(node) {
        if (node.rawName !== 'button') return;

        context.report({
          loc: node.startTag.loc,
          messageId: 'forbidden',
        });
      },
    });
  },
};
