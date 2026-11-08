import { createVuePropsVisitor, propsDeclaration } from '#eslint/rules/consumer/shared/vue-props.js';

export default {
    meta: {
        type: 'suggestion',
        docs: { description: 'Require defineProps calls to be direct variable initializers.' },
        schema: [],
        messages: {
            initializer: 'Assign the defineProps call directly to a variable. Remove wrappers and intermediate expressions while preserving their intended behavior.',
        },
    },

    create(context) {
        return createVuePropsVisitor(context, {
            defineProps(node) {
                if (!propsDeclaration(node)) {
                    context.report({ node: node, messageId: 'initializer' });
                }
            },
        });
    },
};
