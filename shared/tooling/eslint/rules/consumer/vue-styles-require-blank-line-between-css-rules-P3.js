import { cssStyleMessages, forEachVueStyle } from '#eslint/rules/consumer/shared/vue-styles.js';

export default {
    meta: {
        type: 'layout',
        docs: {
            description: 'Require exactly one blank line between sibling CSS rules and at-rules inside Vue style blocks, including nested rules. Run in pass 2 after blank-line cleanup.',
        },
        fixable: 'whitespace',
        schema: [],
        messages: {
            ruleSpacing: 'Separate this CSS rule from the preceding sibling rule with exactly one blank line. Preserve indentation, declarations, and intervening comments. This pass-2 rule restores CSS spacing after pass-1 cleanup.',
            ...cssStyleMessages,
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        return {
            Program() {
                const newline = sourceCode.text.match(/\r\n|[\n\r\u2028\u2029]/u)?.[0] ?? '\n';

                forEachVueStyle(context, function ({ root, offset }) {
                    root.walk((function (node) {
                        if (node.type !== 'rule' && node.type !== 'atrule') {
                            return;
                        }

                        let previous = node.prev();

                        while (previous?.type === 'comment') {
                            if (/^(?:\s*\*)*\s*#?(?:region|endregion)\b/iu.test(previous.text)) {
                                return;
                            }

                            previous = previous.prev();
                        }

                        if (!previous || (previous.type !== 'rule' && previous.type !== 'atrule')) {
                            return;
                        }

                        const whitespace = node.raws.before ?? '';
                        const indentation = whitespace.match(/[^\S\r\n\u2028\u2029]*$/u)[0];
                        const padding = `${newline}${newline}${indentation}`;

                        if (whitespace === padding) {
                            return;
                        }

                        const start = offset + node.source.start.offset;

                        context.report({
                            loc: sourceCode.getLocFromIndex(start),
                            messageId: 'ruleSpacing',
                            fix(fixer) {
                                return fixer.replaceTextRange([start - whitespace.length, start], padding);
                            },
                        });
                    }));
                });
            },
        };
    },
};
