// Separate proven Inertia requests from preceding statements in JS, TS, and Vue
// scripts. The first statement in each script or statement list is exempt.
// Keep return/await and leading comments attached to their enclosing statement.

import { createInertiaBindings } from '#eslint/rules/consumer/shared/inertia-bindings.js';
import { isLineDirective } from '#eslint/rules/shared/comments.js';

const statementLists = new Set(['Program', 'BlockStatement', 'SwitchCase', 'StaticBlock', 'TSModuleBlock']);
const functionBoundaries = new Set(['ArrowFunctionExpression', 'FunctionExpression', 'FunctionDeclaration', 'PropertyDefinition', 'AccessorProperty']);

export default {
    meta: {
        type: 'layout',
        docs: {
            description: 'Require a blank line before statements containing Inertia requests in JavaScript, TypeScript, and Vue scripts. Exempt the first statement in each script or statement list and preserve comments and directive targets.',
        },
        fixable: 'whitespace',
        schema: [],
        messages: {
            spacing: 'Add a blank line before this Inertia request statement. Keep return/await and leading comments or directives attached to the statement. The first statement in each script or block is exempt.',
            manual: 'Add a blank line before this Inertia request statement while preserving the intervening ESLint or TypeScript line directive. Move the directive with its target statement before inserting separation. Keep return/await and leading comments attached.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const bindings = createInertiaBindings(sourceCode);
        const calls = [];
        const reported = new WeakSet();
        const document = sourceCode.parserServices.getDocumentFragment?.();
        const scripts = document?.children.filter(function (node) {
            return node.type === 'VElement' && node.rawName === 'script';
        });
        const newline = sourceCode.text.match(/\r\n|[\n\r\u2028\u2029]/u)?.[0] ?? '\n';

        function checkCall(call) {
            if (!bindings.request(call)) {
                return;
            }

            let statement = call;

            while (statement.parent && !statementLists.has(statement.parent.type)) {
                if (functionBoundaries.has(statement.parent.type)) {
                    return;
                }

                statement = statement.parent;
            }

            const parent = statement.parent;
            let siblings = parent?.type === 'SwitchCase' ? parent.consequent : parent?.body;

            if (!Array.isArray(siblings)) {
                return;
            }

            if (scripts) {
                const script = scripts.find(function (node) {
                    return node.startTag.range[1] <= call.range[0] && call.range[1] <= (node.endTag?.range[0] ?? node.range[1]);
                });

                if (!script) {
                    return;
                }

                siblings = siblings.filter(function (node) {
                    return script.startTag.range[1] <= node.range[0] && node.range[1] <= (script.endTag?.range[0] ?? script.range[1]);
                });
            }

            const index = siblings.indexOf(statement);

            if (index <= 0 || reported.has(statement)) {
                return;
            }

            const previous = siblings[index - 1];
            const comments = sourceCode.getCommentsBefore(statement).filter(function (comment) {
                return comment.range[0] >= previous.range[1];
            });
            const parts = [previous, ...comments, statement];
            const needsSpacing = parts.slice(1).every(function (next, position) {
                const before = parts[position];

                return next.loc.start.line <= before.loc.end.line + 1
                    && sourceCode.text.slice(before.range[1], next.range[0]).trim() === '';
            });

            if (!needsSpacing) {
                return;
            }

            const anchor = comments.find(function (comment) {
                return comment.loc.start.line > previous.loc.end.line;
            }) ?? statement;
            const beforeAnchor = parts[parts.indexOf(anchor) - 1];
            const safe = !comments.some(function (comment) {
                return comment.range[1] <= anchor.range[0] && isLineDirective(comment);
            });
            const indent = sourceCode.lines[anchor.loc.start.line - 1].match(/^[\t ]*/u)[0];
            reported.add(statement);

            context.report({
                node: statement,
                messageId: safe ? 'spacing' : 'manual',
                fix(fixer) {
                    if (!safe) {
                        return null;
                    }

                    return fixer.replaceTextRange([beforeAnchor.range[1], anchor.range[0]], newline + newline + indent);
                },
            });
        }

        return {
            CallExpression(node) {
                calls.push(node);
            },
            'Program:exit'() {
                bindings.registerForms(calls);

                for (const call of calls) {
                    checkCall(call);
                }
            },
        };
    },
};
