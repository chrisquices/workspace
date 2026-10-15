export default {
    meta: {
        type: 'layout',
        docs: {description: 'Require a blank line after if statements unless followed by another if statement.'},
        fixable: 'whitespace',
        schema: [],
        messages: {
            spacing: 'Add a blank line after this if statement, unless the next statement is another if.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const newline = sourceCode.text.match(/\r\n|[\n\r\u2028\u2029]/u)?.[0] ?? '\n';

        function checkStatements(statements) {
            for (let index = 1; index < statements.length; index++) {
                const previous = statements[index - 1];
                const current = statements[index];
                if (previous.type !== 'IfStatement' || current.type === 'IfStatement') continue;

                const comments = sourceCode.getCommentsBefore(current).filter(comment => comment.range[0] >= previous.range[1]);
                const parts = [previous, ...comments, current];
                if (parts.some((part, position) => position > 0 && part.loc.start.line > parts[position - 1].loc.end.line + 1)) continue;

                // Keep leading comments with the following statement and trailing comments with the if.
                const anchor = comments.find(comment => comment.loc.start.line > previous.loc.end.line) ?? current;
                context.report({
                    node: previous,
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
        }

        function checkBody(node) {
            checkStatements(node.body);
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
