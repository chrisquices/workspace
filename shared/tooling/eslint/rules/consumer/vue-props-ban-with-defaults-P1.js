import { createVuePropsVisitor } from '#eslint/rules/consumer/shared/vue-props.js';

export default {
    meta: {
        type: 'suggestion',
        docs: { description: 'Disallow withDefaults in consumer Vue script setup.' },
        schema: [],
        messages: {
            defaults: 'Remove withDefaults and use a direct defineProps declaration. Review existing defaults and callers to preserve intended behavior during the rewrite.',
        },
    },

    create(context) {
        return createVuePropsVisitor(context, {
            withDefaults(node) {
                context.report({ node: node, messageId: 'defaults' });
            },
        });
    },
};
