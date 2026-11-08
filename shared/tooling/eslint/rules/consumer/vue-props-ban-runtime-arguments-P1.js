import { createVuePropsVisitor } from '#eslint/rules/consumer/shared/vue-props.js';

export default {
    meta: {
        type: 'suggestion',
        docs: { description: 'Require an empty runtime argument list for defineProps.' },
        schema: [],
        messages: {
            arguments: 'Remove runtime arguments from defineProps and express the prop contract in its TypeScript type argument. Preserve requiredness and review defaults, validators, and callers during the rewrite.',
        },
    },

    create(context) {
        return createVuePropsVisitor(context, {
            defineProps(node) {
                if (node.arguments.length !== 0) {
                    context.report({ node: node, messageId: 'arguments' });
                }
            },
        });
    },
};
