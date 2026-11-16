
// Use exactly one `require` or `ban` policy keyword, immediately after the subject.
// Follow it with the constraint. Resolve the complete allowed category and subject
// first so their internal hyphens remain part of those values.

import { ruleFilename } from '#eslint/helpers/rule-filename.js';
import { ruleCategory } from '#eslint/rules-for-rules/eslint-rules-require-category-prefix-P1.js';
import { ruleSubject } from '#eslint/rules-for-rules/eslint-rules-require-subject-P1.js';

export default {
    meta: {
        type: 'suggestion',
        docs: { description: 'Require exactly one require or ban policy keyword between the subject and constraint in an ESLint rule filename.' },
        schema: [],
        messages: {
            policy: 'Rename {{filename}} using category-subject-require-constraint or category-subject-ban-constraint before the priority suffix. Use exactly one require or ban policy keyword. Replace no or disallow in that position.',
        },
    },

    create(context) {
        return {
            Program() {
                const { filename, name } = ruleFilename(context.filename);
                const category = ruleCategory(name);
                const subject = category && ruleSubject(name, category);

                if (!subject) {
                    return;
                }

                const words = name.slice(category.length + subject.length + 2).split('-');
                const policies = words.filter(function (word) { return word === 'require' || word === 'ban'; });

                if (policies.length !== 1 || !['require', 'ban'].includes(words[0]) || words.length < 2) {
                    context.report({ loc: { line: 1, column: 0 }, messageId: 'policy', data: { filename: filename } });
                }
            },
        };
    },
};
