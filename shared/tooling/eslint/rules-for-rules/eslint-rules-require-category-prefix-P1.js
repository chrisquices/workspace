
// Begin each rule filename with a category from the allowlist below.
// Categories can contain multiple hyphenated words. Match the longest allowed
// category before reading the subject. When adding a category, configure its
// subjects in the subject rule and its source-file scope in eslint.config.js.

import { matchRulePrefix, ruleFilename } from '#eslint/helpers/rule-filename.js';

const categories = ['js', 'vue', 'html', 'ui', 'general', 'eslint', 'package-inertia-helper', 'package-ui-engines'];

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
                        data: { filename: filename, categories: categories.join(', ') },
                    });
                }
            },
        };
    },
};
