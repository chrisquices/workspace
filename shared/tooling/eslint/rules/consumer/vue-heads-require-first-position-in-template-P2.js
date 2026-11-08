import { createVueHeadVisitor } from '#eslint/rules/consumer/shared/vue-heads.js';

export default {
    meta: {
        type: 'suggestion',
        docs: { description: 'Require existing Inertia Head components to be the first direct child of the root template.' },
        schema: [],
        messages: {
            position: 'Move <{{name}}> directly inside the root <template> as its first content, before comments and other markup. Preserve its attributes, metadata children, and conditional behavior when repositioning it manually.',
        },
    },

    create(context) {
        return createVueHeadVisitor(context, function (node, template) {
            const preceding = node.parent === template
                ? context.sourceCode.text.slice(template.startTag.range[1], node.range[0]) : null;

            if (preceding === null || preceding.trim() !== '') {
                context.report({ node: node, messageId: 'position', data: { name: node.rawName } });
            }
        });
    },
};
