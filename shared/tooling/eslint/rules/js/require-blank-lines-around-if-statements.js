export default {
    meta: {
        type: 'layout',
        docs: {description: 'Require blank lines around multi-line if statements without padding the start of a function.'},
        fixable: 'whitespace',
        schema: [],
        messages: {
            spacing: 'Add a blank line {{position}} this multi-line if statement.',
            functionPadding: 'Remove the blank line between the function opening brace and its first if statement.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const newline = sourceCode.text.match(/\r\n|[\n\r\u2028\u2029]/u)?.[0] ?? '\n';

        function isMultiLineIf(statement) {
            return statement.type === 'IfStatement' && statement.loc.start.line !== statement.loc.end.line;
        }

        function checkStatements(statements) {
            for (let index = 1; index < statements.length; index++) {
                const previous = statements[index - 1];
                const current = statements[index];
                if (!isMultiLineIf(previous) && !isMultiLineIf(current)) continue;

                const comments = sourceCode.getCommentsBefore(current).filter(comment => comment.range[0] >= previous.range[1]);
                const parts = [previous, ...comments, current];
                if (parts.some((part, position) => position > 0 && part.loc.start.line > parts[position - 1].loc.end.line + 1)) continue;

                // Keep leading comments with the following statement and trailing comments with the previous one.
                const anchor = comments.find(comment => comment.loc.start.line > previous.loc.end.line) ?? current;
                const before = isMultiLineIf(current);
                context.report({
                    node: before ? current : previous,
                    messageId: 'spacing',
                    data: {position: before ? 'before' : 'after'},
                    fix(fixer) {
                        const start = sourceCode.getIndexFromLoc({line: anchor.loc.start.line, column: 0});
                        const prefix = sourceCode.text.slice(start, anchor.range[0]);
                        if (prefix.trim()) {
                            const indent = sourceCode.lines[previous.loc.start.line - 1].match(/^[\t ]*/u)[0];
                            return fixer.insertTextBefore(anchor, newline + newline + indent);
                        }
                        return fixer.insertTextBeforeRange([start, start], newline);
                    },
                });
            }
        }

        function checkBody(node) {
            checkStatements(node.body);

            if (node.type !== 'BlockStatement' || node.parent?.body !== node
                || !['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'].includes(node.parent.type)) return;

            const first = node.body[0];
            if (first?.type !== 'IfStatement') return;

            const opening = sourceCode.getFirstToken(node);
            if (first.loc.start.line <= opening.loc.end.line + 1) return;

            const range = [opening.range[1], first.range[0]];
            // Leave intervening comments and their line-sensitive directives intact.
            if (sourceCode.text.slice(...range).trim()) return;

            context.report({
                node: first,
                messageId: 'functionPadding',
                fix(fixer) {
                    const indent = sourceCode.lines[first.loc.start.line - 1].slice(0, first.loc.start.column);
                    return fixer.replaceTextRange(range, newline + indent);
                },
            });
        }

        return {
            Program: checkBody,
            BlockStatement: checkBody,
            StaticBlock: checkBody,
            TSModuleBlock: checkBody,
            SwitchCase(node) {
                checkStatements(node.consequent);
            },
        };
    },
};
