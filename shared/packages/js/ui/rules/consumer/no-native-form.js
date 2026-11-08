export default {
  meta: {
    type: 'suggestion',
    docs: { description: 'forbid native form elements in Vue consumer templates' },
    schema: [],
    messages: { forbidden: 'Replace native <form> with the UI kit\'s <Form>. Import Form and preserve submission behavior and layout.' },
  },

  create(context) {
    const services = context.sourceCode.parserServices;
    if (!services.defineTemplateBodyVisitor) return {};

    return services.defineTemplateBodyVisitor({
      VElement(node) {
        if (node.rawName !== 'form') return;

        context.report({
          loc: node.startTag.loc,
          messageId: 'forbidden',
        });
      },
    });
  },
};
