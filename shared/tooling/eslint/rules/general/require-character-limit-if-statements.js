const characterLimit = 60;

export default {
    meta: {
        type: 'layout',
        docs: {description: 'Require braces and multiple lines for unbraced single-line if statements exceeding 60 characters.'},
        fixable: 'code',
        schema: [],
        messages: {
            length: 'This single-line if statement is {{length}} characters; the limit is 60, excluding indentation. Wrap its body in braces on separate lines.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const newline = sourceCode.text.match(/\r\n|[\n\r\u2028\u2029]/u)?.[0] ?? '\n';

        function indentation(node) {
            return sourceCode.lines[node.loc.start.line - 1].match(/^[\t ]*/u)[0];
        }

        return {
            IfStatement(node) {
                if (node.consequent.type === 'BlockStatement' || node.loc.start.line !== node.loc.end.line) return;

                const length = Array.from(sourceCode.getText(node)).length;
                if (length <= characterLimit) return;

                context.report({
                    node,
                    messageId: 'length',
                    data: {length},
                    fix(fixer) {
                        // Block-scoping a legacy function declaration can change its bindings.
                        if (node.consequent.type === 'FunctionDeclaration') return null;

                        const indent = indentation(node);
                        let unit = indent.includes('\t') ? '\t' : '    ';
                        for (let parent = node.parent; parent; parent = parent.parent) {
                            const parentIndent = indentation(parent);
                            if (parent.loc.start.line < node.loc.start.line && indent.startsWith(parentIndent)
                                && parentIndent.length < indent.length) {
                                unit = indent.slice(parentIndent.length);
                                break;
                            }
                        }

                        const body = sourceCode.getText(node.consequent);
                        return fixer.replaceText(node.consequent, `{${newline}${indent}${unit}${body}${newline}${indent}}`);
                    },
                });
            },
        };
    },
};
