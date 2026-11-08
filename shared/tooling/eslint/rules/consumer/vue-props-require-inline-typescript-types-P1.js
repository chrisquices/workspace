import { createVuePropsVisitor, propsType } from '#eslint/rules/consumer/shared/vue-props.js';

export default {
    meta: {
        type: 'suggestion',
        docs: { description: 'Require one inline TypeScript object type argument for defineProps.' },
        schema: [],
        messages: {
            type: 'Pass one inline TypeScript object type to defineProps, such as defineProps<{ customer: Customer }>(). Inline named prop types while preserving prop names, optional markers, unions, and nested types.',
        },
    },

    create(context) {
        return createVuePropsVisitor(context, {
            defineProps(node) {
                if (!propsType(node)) {
                    context.report({ node: node, messageId: 'type' });
                }
            },
        });
    },
};
