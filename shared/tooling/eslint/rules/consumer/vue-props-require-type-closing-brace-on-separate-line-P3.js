import { createVuePropsVisitor, propsType } from '#eslint/rules/consumer/shared/vue-props.js';

export default {
    meta: {
        type: 'layout',
        docs: { description: 'Place the defineProps type closing brace on a separate line after its members.' },
        schema: [],
        messages: {
            closingBrace: 'Move the inline props type closing brace to a line after the last member. Empty types also need their closing brace below the opening brace.',
        },
    },

    create(context) {
        return createVuePropsVisitor(context, {
            defineProps(node) {
                const type = propsType(node);

                if (type && type.loc.end.line <= (type.members.at(-1)?.loc.end.line ?? type.loc.start.line)) {
                    context.report({ node: type, messageId: 'closingBrace' });
                }
            },
        });
    },
};
