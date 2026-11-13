// Isolate the top-level defineExpose macro, including beside other calls.
// Only compare statements in the same script setup block: never pad script
// boundaries or match local functions/methods named defineExpose.
// Preserve comment ownership and leave line-sensitive moves for manual repair.
import {findVariable, unwrapExpression} from '#eslint/rules/shared/import-bindings.js';
import {isLineDirective} from '#eslint/rules/shared/comments.js';

export default {
    meta: {
        type: 'layout',
        docs: {description: 'Require blank lines around top-level defineExpose calls in Vue script setup, without padding script tag boundaries.'},
        fixable: 'whitespace',
        schema: [],
        messages: {
            spacing: 'Add a blank line {{position}} defineExpose(). Keep leading documentation and trailing comments attached to their statements; do not add padding against script tags.',
            manual: 'Add a blank line {{position}} defineExpose() manually, preserving line-sensitive directives and their target statements.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const document = sourceCode.parserServices.getDocumentFragment?.();
        if (!document) return {};

        const scripts = document.children.filter((node) => node.type === 'VElement' && node.rawName === 'script'
            && node.startTag.attributes.some((attribute) => !attribute.directive && attribute.key.name === 'setup'));
        if (!scripts.length) return {};

        const newline = sourceCode.text.match(/\r\n|[\n\r\u2028\u2029]/u)?.[0] ?? '\n';
        const lineDirectives = sourceCode.getAllComments().filter(isLineDirective);

        function isDefineExpose(statement) {
            if (statement.type !== 'ExpressionStatement') return false;
            const expression = unwrapExpression(statement.expression);
            if (expression?.type !== 'CallExpression' || expression.optional) return false;
            const callee = expression.callee;
            if (callee.type !== 'Identifier' || callee.name !== 'defineExpose') return false;
            return !findVariable(callee, sourceCode)?.defs.length;
        }

        return {
            Program(node) {
                for (const script of scripts) {
                    const statements = node.body.filter((statement) => statement.type !== 'EmptyStatement'
                        && script.startTag.range[1] <= statement.range[0]
                        && statement.range[1] <= (script.endTag?.range[0] ?? script.range[1]));

                    for (let index = 1; index < statements.length; index++) {
                        const previous = statements[index - 1];
                        const current = statements[index];
                        const currentExpose = isDefineExpose(current);
                        if (!currentExpose && !isDefineExpose(previous)) continue;

                        const comments = sourceCode.getCommentsBefore(current).filter((comment) => comment.range[0] >= previous.range[1]);
                        const boundaries = [previous, ...comments, current];
                        const separated = boundaries.slice(1).some((next, position) => sourceCode.lines
                            .slice(boundaries[position].loc.end.line, next.loc.start.line - 1)
                            .some((line) => line.trim() === ''));
                        if (separated) continue;

                        const anchor = comments.find((comment) => comment.loc.start.line > previous.loc.end.line
                            || (comment.type === 'Block' && sourceCode.getText(comment).startsWith('/**'))) ?? current;
                        const beforeAnchor = boundaries[boundaries.indexOf(anchor) - 1];
                        const sameLine = anchor.loc.start.line === beforeAnchor.loc.end.line;
                        const safe = !comments.some((comment) => comment.loc.start.line === previous.loc.end.line && isLineDirective(comment))
                            && !(sameLine && lineDirectives.some((comment) => comment.loc.start.line <= anchor.loc.start.line
                                && comment.loc.end.line + 1 >= anchor.loc.start.line));

                        context.report({
                            node: currentExpose ? current : previous,
                            messageId: safe ? 'spacing' : 'manual',
                            data: {position: currentExpose ? 'before' : 'after'},
                            fix(fixer) {
                                if (!safe) return null;
                                if (sameLine) {
                                    const gap = sourceCode.text.slice(beforeAnchor.range[1], anchor.range[0]).match(/\s*$/u)[0];
                                    const indent = sourceCode.lines[anchor.loc.start.line - 1].match(/^[\t ]*/u)[0];
                                    return fixer.replaceTextRange([anchor.range[0] - gap.length, anchor.range[0]], newline + newline + indent);
                                }

                                const start = sourceCode.getIndexFromLoc({line: anchor.loc.start.line, column: 0});
                                return fixer.insertTextBeforeRange([start, start], newline);
                            },
                        });
                    }
                }
            },
        };
    },
};
