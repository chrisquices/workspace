const importTypes = new Set(['ImportDeclaration', 'TSImportEqualsDeclaration']);

export default {
    meta: {
        type: 'layout',
        docs: {description: 'Disallow blank lines between consecutive import declarations.'},
        fixable: 'whitespace',
        schema: [],
        messages: {
            spacing: 'Remove the blank lines between these imports. Keep consecutive import declarations together.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;

        return {
            Program(node) {
                for (let index = 1; index < node.body.length; index++) {
                    const previous = node.body[index - 1];
                    const current = node.body[index];
                    if (!importTypes.has(previous.type) || !importTypes.has(current.type)) continue;

                    const range = [previous.range[1], current.range[0]];
                    const gap = sourceCode.text.slice(...range);
                    // Comments separate import groups and keep their own spacing rules.
                    if (!/^\s*$/u.test(gap)) continue;

                    const replacement = gap.replace(/(\r\n|[\n\r\u2028\u2029])(?:[^\S\r\n\u2028\u2029]*(?:\r\n|[\n\r\u2028\u2029]))+/gu, '$1');
                    if (replacement === gap) continue;

                    context.report({
                        node: current,
                        messageId: 'spacing',
                        fix(fixer) {
                            return fixer.replaceTextRange(range, replacement);
                        },
                    });
                }
            },
        };
    },
};
