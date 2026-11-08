export const pass = 1;

export default {
    meta: {
        type: 'layout',
        docs: {
            description: 'Remove every empty or whitespace-only line from the entire Vue file in pass 1, including script, template, style, comments, and literal content. Pass 2 adds required spacing.',
        },
        fixable: 'whitespace',
        schema: [],
        messages: {
            blankLine: 'Remove these blank or whitespace-only lines. Pass 1 covers the entire Vue file, including script, template, style, comments, and literal content. Pass 2 adds spacing required by other rules.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const lines = sourceCode.lines;

        return {
            Program() {
                for (let index = 0; index < lines.length; index++) {
                    if (lines[index].trim() !== '') {
                        continue;
                    }

                    const start = sourceCode.getIndexFromLoc({ line: index + 1, column: 0 });

                    while (index + 1 < lines.length && lines[index + 1].trim() === '') {
                        index++;
                    }

                    const end = index + 1 < lines.length
                        ? sourceCode.getIndexFromLoc({ line: index + 2, column: 0 })
                        : sourceCode.text.length;

                    if (start === end) {
                        continue;
                    }

                    context.report({
                        loc: {
                            start: sourceCode.getLocFromIndex(start),
                            end: sourceCode.getLocFromIndex(end),
                        },
                        messageId: 'blankLine',
                        fix(fixer) {
                            return fixer.removeRange([start, end]);
                        },
                    });
                }
            },
        };
    },
};
