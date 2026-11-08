
// End each rule filename with -P<number>.js, using a nonnegative safe integer.
// Choose the priority by the rule's responsibility.
// P0 performs baseline cleanup.
// P1 performs code transformations and token-level formatting.
// P2 organizes code and controls placement.
// P3 applies final whitespace, spacing, and indentation.
// Numeric gaps allow intermediate priorities when ordering requires them.

import { ruleFilename } from '#eslint/rules/meta/shared/rule-filename.js';

export default {
    meta: {
        type: 'suggestion',
        docs: { description: 'Require ESLint rule filenames to end in a numeric priority suffix such as -P0.js or -P10.js.' },
        schema: [],
        messages: {
            suffix: 'Rename {{filename}} to end in -P<number>.js, using a nonnegative safe integer such as -P0.js or -P10.js. Put the priority after the descriptive rule name.',
        },
    },

    create(context) {
        return {
            Program() {
                const { filename, priority } = ruleFilename(context.filename);

                if (!Number.isSafeInteger(priority) || priority < 0) {
                    context.report({ loc: { line: 1, column: 0 }, messageId: 'suffix', data: { filename: filename } });
                }
            },
        };
    },
};
