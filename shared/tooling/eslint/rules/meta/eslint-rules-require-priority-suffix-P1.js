import { ruleFilename } from './shared/rule-filename.js';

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
                    context.report({ loc: { line: 1, column: 0 }, messageId: 'suffix', data: { filename } });
                }
            },
        };
    },
};
