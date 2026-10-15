const exportTypes = new Set([
    'ExportNamedDeclaration', 'ExportDefaultDeclaration', 'ExportAllDeclaration',
    'TSExportAssignment', 'TSNamespaceExportDeclaration',
]);

export default {
    meta: {
        type: 'layout',
        docs: {description: 'Require a blank line between consecutive export declarations.'},
        fixable: 'whitespace',
        schema: [],
        messages: {
            spacing: 'Add a blank line between these export declarations.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const newline = sourceCode.text.match(/\r\n|[\n\r\u2028\u2029]/u)?.[0] ?? '\n';

        return {
            Program(node) {
                const comments = sourceCode.getAllComments();

                for (let index = 1; index < node.body.length; index++) {
                    const previous = node.body[index - 1];
                    const current = node.body[index];
                    if (!exportTypes.has(previous.type) || !exportTypes.has(current.type)) continue;

                    const between = comments.filter(comment => comment.range[0] >= previous.range[1]
                        && comment.range[1] <= current.range[0]);
                    let hasBlankLine = false;
                    for (let line = previous.loc.end.line + 1; line < current.loc.start.line; line++) {
                        if (!sourceCode.lines[line - 1].trim()
                            && !between.some(comment => comment.loc.start.line <= line && comment.loc.end.line >= line)) {
                            hasBlankLine = true;
                            break;
                        }
                    }
                    if (hasBlankLine) continue;

                    // Keep leading documentation with its export and trailing comments with the preceding export.
                    const anchor = between.find(comment => comment.loc.start.line > previous.loc.end.line) ?? current;
                    context.report({
                        node: current,
                        messageId: 'spacing',
                        fix(fixer) {
                            if (anchor.loc.start.line === previous.loc.end.line) {
                                return fixer.insertTextBefore(anchor, newline + newline);
                            }
                            const start = sourceCode.getIndexFromLoc({line: anchor.loc.start.line, column: 0});
                            return fixer.insertTextBeforeRange([start, start], newline);
                        },
                    });
                }
            },
        };
    },
};
