
// Use lowercase words and numbers separated by single hyphens in the descriptive
// filename. Keep the P in the numeric priority suffix uppercase. The shared
// filename parser separates that suffix before this rule checks kebab case.

import { ruleFilename } from '#eslint/rules/meta/shared/rule-filename.js';

export default {
    meta: {
        type: 'suggestion',
        docs: { description: 'Require lowercase kebab-case ESLint rule filenames before their uppercase priority suffix.' },
        schema: [],
        messages: {
            kebabCase: 'Rename {{filename}} using lowercase words and numbers separated by single hyphens before the priority suffix, as in js-functions-ban-arrow-syntax-P1.js. Keep the suffix P uppercase.',
        },
    },

    create(context) {
        return {
            Program() {
                const { filename, name } = ruleFilename(context.filename);

                if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u.test(name)) {
                    context.report({ loc: { line: 1, column: 0 }, messageId: 'kebabCase', data: { filename: filename } });
                }
            },
        };
    },
};
