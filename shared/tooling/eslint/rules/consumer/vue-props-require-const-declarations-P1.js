import { createVuePropsVisitor, propsDeclaration } from '#eslint/rules/consumer/shared/vue-props.js';

export default {
    meta: {
        type: 'suggestion',
        docs: { description: 'Require const for defineProps variable declarations.' },
        schema: [],
        messages: {
            kind: 'Declare the defineProps result with const. Review any later reassignment and preserve its intended behavior when rewriting it.',
        },
    },

    create(context) {
        return createVuePropsVisitor(context, {
            defineProps(node) {
                const statement = propsDeclaration(node)?.parent;

                if (statement && (statement.type !== 'VariableDeclaration' || statement.kind !== 'const')) {
                    context.report({ node: node, messageId: 'kind' });
                }
            },
        });
    },
};
