import {isEngineFactory} from '../shared/engine.js';

export default {
    meta: {
        type: 'suggestion',
        docs: {description: 'Require engine code inside regions with 120-character opening markers and no blank lines after openings, except the final init call and return statement.'},
        fixable: 'code',
        schema: [],
        messages: {
            outside: 'Place this entire statement inside a comment region. Only the final init(); followed by the final return statement may remain outside regions.',
            format: 'Use // region ----- <Region Name> followed by a space and trailing hyphens, totaling 120 characters from // to the last hyphen, excluding indentation. Found {{length}} characters.',
            tooLong: 'Shorten this region name so the opening marker fits 120 characters, including // region ----- and at least one trailing hyphen, excluding indentation.',
            openingPadding: 'Remove the blank lines immediately after this region opening.',
        },
    },

    create(context) {
        const source = context.sourceCode;

        function validateOpeningPadding(comment) {
            const next = source.getTokenAfter(comment, {includeComments: true});
            if (!next || next.loc.start.line <= comment.loc.end.line + 1) return;

            const range = [comment.range[1], next.range[0]];
            const gap = source.text.slice(...range);
            if (!/^\s*$/u.test(gap)) return;

            context.report({
                node: comment,
                messageId: 'openingPadding',
                fix(fixer) {
                    const newline = gap.match(/\r\n|[\n\r\u2028\u2029]/u)?.[0] ?? '\n';
                    const indent = source.lines[next.loc.start.line - 1].slice(0, next.loc.start.column);
                    return fixer.replaceTextRange(range, newline + indent);
                },
            });
        }

        function validateOpening(comment) {
            const text = context.sourceCode.getText(comment);
            const match = /^\/\/\s*region\s+[-=]+\s+(.+?)\s+[-=]+\s*$/.exec(text);
            if (!match) {
                context.report({node: comment, messageId: 'format', data: {length: Array.from(text).length}});
                return;
            }

            const prefix = `// region ----- ${match[1]} `;
            const padding = 120 - Array.from(prefix).length;
            if (padding < 1) {
                context.report({node: comment, messageId: 'tooLong'});
                return;
            }

            const expected = prefix + '-'.repeat(padding);
            if (text !== expected) {
                context.report({
                    node: comment,
                    messageId: 'format',
                    data: {length: Array.from(text).length},
                    fix(fixer) {
                        return fixer.replaceTextRange(comment.range, expected);
                    },
                });
            }
        }

        function validateEngine(node) {
            if (!isEngineFactory(node)) return;

            const statements = node.body.body;
            const regions = [];
            const openings = [];

            for (const comment of context.sourceCode.getAllComments()) {
                if (comment.type !== 'Line' || comment.range[0] <= node.body.range[0] || comment.range[1] >= node.body.range[1]) continue;

                if (/^\s*region\b/.test(comment.value)) {
                    validateOpening(comment);
                    validateOpeningPadding(comment);
                }

                // Nested function or expression regions cannot cover engine-body statements.
                if (statements.some(statement => statement.range[0] <= comment.range[0] && comment.range[1] <= statement.range[1])) continue;

                if (/^\s*region\b/.test(comment.value)) {
                    openings.push(comment);
                } else if (/^\s*endregion\b/.test(comment.value)) {
                    const opening = openings.pop();
                    if (opening) regions.push([opening.range[1], comment.range[0]]);
                }
            }

            const last = statements.at(-1);
            const penultimate = statements.at(-2);
            const hasFinalPair = last?.type === 'ReturnStatement'
                && penultimate?.type === 'ExpressionStatement'
                && penultimate.expression.type === 'CallExpression'
                && !penultimate.expression.optional
                && penultimate.expression.callee.type === 'Identifier'
                && penultimate.expression.callee.name === 'init'
                && penultimate.expression.arguments.length === 0;

            for (const statement of statements) {
                if (hasFinalPair && (statement === last || statement === penultimate)) continue;

                if (!regions.some(([start, end]) => start <= statement.range[0] && statement.range[1] <= end)) {
                    context.report({node: statement, messageId: 'outside'});
                }
            }
        }

        return {
            FunctionDeclaration: validateEngine,
            FunctionExpression: validateEngine,
            ArrowFunctionExpression: validateEngine,
        };
    },
};
