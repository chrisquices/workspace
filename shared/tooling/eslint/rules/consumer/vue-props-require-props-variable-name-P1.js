import { createVuePropsVisitor, propsDeclaration } from '#eslint/rules/consumer/shared/vue-props.js';

export default {
    meta: {
        type: 'suggestion',
        docs: { description: 'Require the defineProps result to be bound to the identifier props.' },
        schema: [],
        messages: {
            name: 'Bind the defineProps result to the single identifier props. Replace destructuring or other names and update affected script and template references.',
        },
    },

    create(context) {
        return createVuePropsVisitor(context, {
            defineProps(node) {
                const declaration = propsDeclaration(node);

                if (declaration && (declaration.id.type !== 'Identifier' || declaration.id.name !== 'props')) {
                    context.report({ node: node, messageId: 'name' });
                }
            },
        });
    },
};
