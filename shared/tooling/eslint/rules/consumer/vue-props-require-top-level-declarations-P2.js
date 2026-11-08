import { createVuePropsVisitor, propsDeclaration } from '#eslint/rules/consumer/shared/vue-props.js';

export default {
    meta: {
        type: 'suggestion',
        docs: { description: 'Require defineProps variable declarations at script top level.' },
        schema: [],
        messages: {
            placement: 'Move the defineProps variable declaration to script top level. Preserve dependent references and review any surrounding function or conditional behavior during the move.',
        },
    },

    create(context) {
        return createVuePropsVisitor(context, {
            defineProps(node) {
                const statement = propsDeclaration(node)?.parent;

                if (statement && statement.parent.type !== 'Program') {
                    context.report({ node: node, messageId: 'placement' });
                }
            },
        });
    },
};
