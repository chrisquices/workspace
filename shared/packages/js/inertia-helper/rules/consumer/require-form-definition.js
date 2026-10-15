import { propertyName, factoryName, formDefinition } from '../shared/inertia-helper.js';

export default {
  meta: {
    type: 'problem',
    docs: { description: 'require explicit Inertia Helper form definitions' },
    schema: [],
    messages: {
      definition: 'Define useInertiaHelperForm fields and methods inside the inline form object.',
      unknown: 'Declare this form\'s data fields and methods explicitly in the inline object instead of using spreads or computed member names. Data fields are allowed; the only custom methods are submit() and handleSubmit().',
    },
  },

  create(context) {
    const sourceCode = context.sourceCode;

    return {
      CallExpression(node) {
        if (factoryName(sourceCode, node.callee) !== 'useInertiaHelperForm') return;

        const definition = formDefinition(sourceCode, node);
        if (definition?.type !== 'ObjectExpression') {
          context.report({ node: definition ?? node, messageId: 'definition' });
          return;
        }

        for (const property of definition.properties) {
          if (property.type === 'SpreadElement' || propertyName(property) === undefined) {
            context.report({ node: property, messageId: 'unknown' });
          }
        }
      },
    };
  },
};
