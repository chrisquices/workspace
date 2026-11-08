import { propertyName, unwrapExpression } from '#eslint/rules/shared/import-bindings.js';

const functionTypes = new Set([
    'FunctionDeclaration',
    'FunctionExpression',
    'ArrowFunctionExpression',
    'TSDeclareFunction',
    'TSEmptyBodyFunctionExpression',
]);
const nextLineDirective = /eslint-(?:disable|enable)-next-line\b|@ts-(?:ignore|expect-error)\b/u;

function definedFunction(node) {
    const declaration = node.declaration ?? node;

    if (functionTypes.has(declaration.type)) {
        return declaration;
    }

    if (declaration.type === 'VariableDeclaration') {
        for (const declarator of declaration.declarations) {
            const value = unwrapExpression(declarator.init);

            if (functionTypes.has(value?.type)) {
                return value;
            }
        }
    }

    const value = unwrapExpression(declaration.value);

    return functionTypes.has(value?.type) ? value : null;
}

export default {
    meta: {
        type: 'layout',
        docs: {
            description: 'Require a blank line between consecutive function definitions and methods, including exports and function-valued declarations. Keep documentation attached, treat TypeScript overloads as one function, and run in pass 2.',
        },
        fixable: 'whitespace',
        schema: [],
        messages: {
            spacing: 'Add a blank line between these consecutive function definitions or methods. Keep leading documentation with the following function and trailing comments with the preceding function. Count blank lines outside comments as separators. Run this spacing fix in pass 2.',
            manual: 'Separate these functions with a blank line while preserving the intervening next-line directive. Move the directive with its intended target function before inserting the blank line, keeping documentation attached.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const template = sourceCode.ast.templateBody;
        const templateTokens = sourceCode.parserServices.getTemplateBodyTokenStore?.();
        const newline = sourceCode.text.match(/\r\n|[\n\r\u2028\u2029]/u)?.[0] ?? '\n';

        function tokensFor(node) {
            if (template && templateTokens && node.range[0] >= template.range[0] && node.range[1] <= template.range[1]) {
                return templateTokens;
            }

            return sourceCode;
        }

        function continuesOverload(previous, current, previousFunction) {
            if (previousFunction.body) {
                return false;
            }

            const before = previous.declaration ?? previous;
            const after = current.declaration ?? current;
            const previousName = before.id?.name ?? propertyName(before) ?? (before.key && sourceCode.getText(before.key));
            const currentName = after.id?.name ?? propertyName(after) ?? (after.key && sourceCode.getText(after.key));

            return previousName !== null && previousName !== undefined && previousName === currentName
                && before.static === after.static && before.kind === after.kind;
        }

        function checkFunctions(node) {
            const nodes = node.body ?? node.properties ?? node.consequent;

            for (let index = 1; index < nodes.length; index++) {
                const previous = nodes[index - 1];
                const current = nodes[index];
                const previousFunction = definedFunction(previous);

                if (!previousFunction || !definedFunction(current) || continuesOverload(previous, current, previousFunction)) {
                    continue;
                }

                const comments = tokensFor(current).getCommentsBefore(current).filter(function (comment) {
                    return comment.range[0] >= previous.range[1];
                });
                const boundaries = [previous, ...comments, current];
                const separated = boundaries.slice(1).some(function (next, boundaryIndex) {
                    const before = boundaries[boundaryIndex];

                    return sourceCode.lines.slice(before.loc.end.line, next.loc.start.line - 1).some(function (line) {
                        return line.trim() === '';
                    });
                });

                if (separated) {
                    continue;
                }

                const anchor = comments.find(function (comment) {
                    return comment.loc.start.line > previous.loc.end.line
                        || (comment.type === 'Block' && sourceCode.getText(comment).startsWith('/**'));
                }) ?? current;
                const beforeAnchor = boundaries[boundaries.indexOf(anchor) - 1];
                const safe = !comments.some(function (comment) {
                    return comment.loc.start.line === previous.loc.end.line && nextLineDirective.test(comment.value);
                });

                context.report({
                    node: current,
                    messageId: safe ? 'spacing' : 'manual',
                    fix(fixer) {
                        if (!safe) {
                            return null;
                        }

                        if (anchor.loc.start.line === beforeAnchor.loc.end.line) {
                            const between = sourceCode.text.slice(beforeAnchor.range[1], anchor.range[0]);
                            const whitespace = between.match(/\s*$/u)[0];
                            const indentation = sourceCode.lines[anchor.loc.start.line - 1].match(/^[\t ]*/u)[0];

                            return fixer.replaceTextRange([anchor.range[0] - whitespace.length, anchor.range[0]], newline + newline + indentation);
                        }

                        const start = sourceCode.getIndexFromLoc({ line: anchor.loc.start.line, column: 0 });

                        return fixer.insertTextBeforeRange([start, start], newline);
                    },
                });
            }
        }

        const visitor = {
            Program: checkFunctions,
            BlockStatement: checkFunctions,
            StaticBlock: checkFunctions,
            TSModuleBlock: checkFunctions,
            ClassBody: checkFunctions,
            ObjectExpression: checkFunctions,
            SwitchCase: checkFunctions,
        };

        return sourceCode.parserServices.defineTemplateBodyVisitor?.(visitor, visitor) ?? visitor;
    },
};
