export default {
    meta: {
        type: 'layout',
        docs: {description: 'Match ternary layout to single-line or multiline Vue interpolation.'},
        fixable: 'whitespace',
        schema: [],
        messages: {
            layout: 'Format this ternary to match its interpolation: one line for inline interpolation, or separate condition and branch lines for multiline interpolation.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const services = sourceCode.parserServices;

        if (!services.defineTemplateBodyVisitor) return {};

        const tokenStore = services.getTemplateBodyTokenStore();

        return services.defineTemplateBodyVisitor({
            VExpressionContainer(node) {
                if (node.parent.type !== 'VElement' || !node.expression
                    || node.loc.start.line === node.loc.end.line) return;

                const parts = tokenStore.getTokens(node, {includeComments: true});
                if (parts[0]?.type !== 'VExpressionStart' || parts.at(-1)?.type !== 'VExpressionEnd') return;

                const pending = [{expression: node.expression, depth: 0}];
                const ternaries = [];
                let safe = !parts.some((token) => ['Line', 'Block', 'HTMLComment'].includes(token.type)
                    || /[\r\n\u2028\u2029]/u.test(sourceCode.getText(token)));

                while (pending.length) {
                    const {expression, depth} = pending.pop();
                    if (['FunctionExpression', 'ArrowFunctionExpression', 'ClassExpression'].includes(expression.type)) {
                        safe = false;
                        continue;
                    }
                    if (!sourceCode.visitorKeys[expression.type]) safe = false;
                    const conditional = expression.type === 'ConditionalExpression';
                    if (conditional) ternaries.push({expression, depth});

                    for (const name of sourceCode.visitorKeys[expression.type] ?? []) {
                        const children = Array.isArray(expression[name]) ? expression[name] : [expression[name]];
                        pending.push(...children.filter((child) => child?.type)
                            .map((child) => ({expression: child, depth: depth + (conditional ? 1 : 0)})));
                    }
                }

                if (!ternaries.length) return;

                const indent = sourceCode.lines[node.loc.start.line - 1].match(/^[\t ]*/u)[0];
                const elementIndent = sourceCode.lines[node.parent.loc.start.line - 1].match(/^[\t ]*/u)[0];
                const unit = indent.startsWith(elementIndent) && indent.length > elementIndent.length
                    ? indent.slice(elementIndent.length) : indent.includes('\t') ? '\t' : '    ';
                const newline = sourceCode.text.includes('\r\n') ? '\r\n' : '\n';
                const desired = new Map([
                    [1, newline + indent + unit],
                    [parts.length - 1, newline + indent],
                ]);

                for (const {expression, depth} of ternaries) {
                    const question = parts.findIndex((token) => token.value === '?' && token.type === 'Punctuator'
                        && token.range[0] >= expression.test.range[1] && token.range[1] <= expression.consequent.range[0]);
                    const colon = parts.findIndex((token) => token.value === ':' && token.type === 'Punctuator'
                        && token.range[0] >= expression.consequent.range[1] && token.range[1] <= expression.alternate.range[0]);

                    if (question < 1 || colon < 1) {
                        safe = false;
                        continue;
                    }
                    for (const index of [question, colon]) {
                        desired.set(index, newline + indent + unit.repeat(depth + 2));
                        desired.set(index + 1, ' ');
                    }
                }

                const edits = [...desired].map(([index, text]) => ({range: [parts[index - 1].range[1], parts[index].range[0]], text}))
                    .filter(({range, text}) => sourceCode.text.slice(...range) !== text);
                if (!edits.length) return;
                safe &&= edits.every(({range}) => /^[\t \r\n\f]*$/u.test(sourceCode.text.slice(...range)));

                context.report({
                    node,
                    messageId: 'layout',
                    fix: safe ? (fixer) => edits.map(({range, text}) => fixer.replaceTextRange(range, text)) : undefined,
                });
            },
        });
    },
};
