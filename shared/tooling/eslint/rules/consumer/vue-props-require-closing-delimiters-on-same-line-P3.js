import { createVuePropsVisitor, propsType } from '#eslint/rules/consumer/shared/vue-props.js';

export default {
    meta: {
        type: 'layout',
        docs: { description: 'Keep the defineProps type closing brace and call closing delimiters on the same line.' },
        schema: [],
        messages: {
            closing: 'Put the type closing brace and the defineProps call closing delimiters on the same line, as in }>();. Preserve comments when adjusting the layout.',
        },
    },

    create(context) {
        return createVuePropsVisitor(context, {
            defineProps(node) {
                const type = propsType(node);

                if (type && type.loc.end.line !== node.loc.end.line) {
                    context.report({ node: node, messageId: 'closing' });
                }
            },
        });
    },
};
