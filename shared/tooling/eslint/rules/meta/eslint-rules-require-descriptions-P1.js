export default {
    meta: {
        type: 'suggestion',
        docs: { description: 'Require a nonempty docs description on every resolved ESLint rule, including rules returned by shared factories.' },
        schema: [],
        messages: {
            description: 'Add a nonempty meta.docs.description explaining this rule\'s constraint. For factory-built rules, define the description on the returned rule object.',
        },
    },

    create(context) {
        return {
            Program(node) {
                const metadata = context.settings.workspaceRuleMetadata?.[context.filename];

                if (metadata && (typeof metadata.description !== 'string' || metadata.description.trim() === '')) {
                    context.report({ node, messageId: 'description' });
                }
            },
        };
    },
};
