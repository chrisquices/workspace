
// Put an allowed subject immediately after its category and before the policy.
// Maintain the category-to-subject allowlist below. Multiword subjects such as
// code-regions are single values, matched longest first. An empty list permits
// no subjects for that category until approved values are added here.

import { ruleCategory } from '#eslint/rules/meta/eslint-rules-require-category-prefix-P1.js';
import { matchRulePrefix, ruleFilename } from '#eslint/rules/meta/shared/rule-filename.js';

const subjectsByCategory = {
    js: ['arrays', 'classes', 'numbers', 'strings', 'types', 'exports', 'functions', 'ifs', 'imports', 'inertia-requests', 'interfaces', 'objects', 'statements'],
    vue: ['click-handlers', 'files', 'heads', 'props', 'scripts', 'styles', 'templates'],
    html: ['elements', 'opening-tags', 'closing-tags'],
    ui: ['alert-dialogs', 'buttons', 'button-groups', 'card-fans', 'context-menus', 'dialogs', 'dropdown-menus', 'emptys', 'grids', 'sidebars', 'spacers', 'tables', 'tooltips'],
    general: ['files', 'code-regions', 'comments', 'navigation'],
    eslint: ['rules'],
    'package-inertia-helper': ['forms'],
};

export function ruleSubject(name, category) {
    return matchRulePrefix(name.slice(category.length + 1), subjectsByCategory[category] ?? []);
}

export default {
    meta: {
        type: 'suggestion',
        docs: { description: 'Require an explicitly allowed subject after the longest matching category in every ESLint rule filename.' },
        schema: [],
        messages: {
            subject: 'Rename {{filename}} to put an allowed {{category}} subject immediately after its category and before require or ban. Allowed subjects are {{subjects}}. Hyphenated subjects such as code-regions count as one subject. Keep the category-to-subject allowlist in this rule file authoritative.',
        },
    },

    create(context) {
        return {
            Program() {
                const { filename, name } = ruleFilename(context.filename);
                const category = ruleCategory(name);

                if (category && !ruleSubject(name, category)) {
                    context.report({
                        loc: { line: 1, column: 0 },
                        messageId: 'subject',
                        data: {
                            filename: filename,
                            category: category,
                            subjects: subjectsByCategory[category]?.join(', ') || 'none configured for this category',
                        },
                    });
                }
            },
        };
    },
};
