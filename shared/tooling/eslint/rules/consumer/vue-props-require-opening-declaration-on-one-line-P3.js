import { createVuePropsVisitor, propsDeclaration, propsType } from '#eslint/rules/consumer/shared/vue-props.js';

export default {
    meta: {
        type: 'layout',
        docs: { description: 'Keep the props variable declaration through the opening type brace on one line.' },
        schema: [],
        messages: {
            opening: 'Put the variable declaration, defineProps call, and opening type brace on the same line, as in const props = defineProps<{. Preserve comments when adjusting the layout.',
        },
    },

    create(context) {
        return createVuePropsVisitor(context, {
            defineProps(node) {
                const statement = propsDeclaration(node)?.parent;
                const type = propsType(node);

                if (statement && type && statement.loc.start.line !== type.loc.start.line) {
                    context.report({ node: node, messageId: 'opening' });
                }
            },
        });
    },
};
