import { createVuePropsVisitor, propsType } from '#eslint/rules/consumer/shared/vue-props.js';

export default {
    meta: {
        type: 'layout',
        docs: { description: 'Place each top-level defineProps type member on a separate line below the opening brace.' },
        schema: [],
        messages: {
            property: 'Start each top-level prop type member on its own line below the opening brace and after the preceding member. Keep nested prop types intact.',
        },
    },

    create(context) {
        return createVuePropsVisitor(context, {
            defineProps(node) {
                const type = propsType(node);

                if (!type) {
                    return;
                }

                let previousLine = type.loc.start.line;

                for (const member of type.members) {
                    if (member.loc.start.line <= previousLine) {
                        context.report({ node: member, messageId: 'property' });
                    }

                    previousLine = member.loc.end.line;
                }
            },
        });
    },
};
