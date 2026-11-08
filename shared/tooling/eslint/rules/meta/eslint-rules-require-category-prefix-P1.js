import { matchRulePrefix, ruleFilename } from './shared/rule-filename.js';

const categories = ['js', 'vue', 'html', 'general', 'eslint'];

export function ruleCategory(name) {
    return matchRulePrefix(name, categories);
}

export default {
    meta: {
        type: 'suggestion',
        docs: { description: 'Require an explicitly allowed category prefix in every ESLint rule filename.' },
        schema: [],
        messages: {
            category: 'Rename {{filename}} to start with an allowed category followed by a hyphen. Allowed categories are {{categories}}. Keep the category list in this rule file authoritative.',
        },
    },

    create(context) {
        return {
            Program() {
                const { filename, name } = ruleFilename(context.filename);

                if (!ruleCategory(name)) {
                    context.report({
                        loc: { line: 1, column: 0 },
                        messageId: 'category',
                        data: { filename, categories: categories.join(', ') },
                    });
                }
            },
        };
    },
};
