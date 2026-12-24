// @description Order Vue script imports, types and interfaces, and props. In synchronous script setup, place defineExpose immediately after defineOptions when both are present.
// Order statements independently inside each Vue script block as imports,
// types/interfaces, defineProps, then remaining statements. Sections may be absent.
// Hoist static imports and erased types in comment-free scripts, preserving the
// relative order of imports and executable statements. Executable props moves,
// comment ownership, and ambiguous automatic-semicolon boundaries stay manual.

import { getVuePropsMacroName } from "#eslint/get-vue-props-macro-name.js";
import { resolveVariableBinding } from "#eslint/resolve-variable-binding.js";
import { unwrapExpression } from "#eslint/unwrap-expression.js";

const sections = ["imports", "types/interfaces", "defineProps", "other statements"];

export default {
    meta: {
        type: "suggestion",
        description: "Order Vue script imports, types and interfaces, and props. In synchronous script setup, place defineExpose immediately after defineOptions when both are present.",
        fixable: "code",
        schema: [],
        messages: {
            exposeAfterOptions: "Place defineExpose() immediately after defineOptions(). Preserve initialization order for exposed values when moving the call.",
            order: "Move {{section}} before {{previous}} in this script block. The required order is imports, types/interfaces, defineProps, then other statements. Keep comments attached and review initialization dependencies and side effects before reordering manually.",
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const document = sourceCode.parserServices.getDocumentFragment?.();

        if (!document) {
            return {};
        }

        const scripts = document.children.filter(function (node) {
            return node.type === "VElement" && node.rawName === "script";
        });
        const setup = scripts.find(function (script) { return (script.startTag.attributes.some(function (attr) { return (!attr.directive && attr.key.name === "setup"); })); });
        let hasSetupAwait = false;

        function isMacroCall(statement, name) {
            if (statement.type !== "ExpressionStatement") {
                return false;
            }

            const call = unwrapExpression(statement.expression);

            return call?.type === "CallExpression" && !call.optional && call.callee.type === "Identifier"
                && call.callee.name === name && !resolveVariableBinding(call.callee, sourceCode)?.defs.length;
        }

        function isPropsExpression(expression) {
            const node = unwrapExpression(expression);

            if (node?.type !== "CallExpression") {
                return false;
            }

            const name = getVuePropsMacroName(node.callee, sourceCode);

            return name === "defineProps" || (name === "withDefaults" && isPropsExpression(node.arguments[0]));
        }

        function sectionOf(statement) {
            const node = ["ExportNamedDeclaration", "ExportDefaultDeclaration"].includes(statement.type) && statement.declaration
                ? statement.declaration
                : statement;

            if (["ImportDeclaration", "TSImportEqualsDeclaration"].includes(node.type)) {
                return 0;
            }

            const typeExport = node.exportKind === "type" || (node.type === "ExportNamedDeclaration"
                && node.specifiers.length > 0 && node.specifiers.every(function (specifier) {
                return specifier.exportKind === "type";
            }));

            if (["TSTypeAliasDeclaration", "TSInterfaceDeclaration"].includes(node.type) || typeExport) {
                return 1;
            }

            if ((node.type === "ExpressionStatement" && isPropsExpression(node.expression))
                || (node.type === "VariableDeclaration" && node.declarations.some(function (declaration) {
                    return isPropsExpression(declaration.init);
                }))) {
                return 2;
            }

            return 3;
        }

        return {
            'AwaitExpression, ForOfStatement[await=true]'(node) {
                if (setup && node.range[0] >= setup.startTag.range[1] && node.range[1] <= setup.range[1]
                    && sourceCode.getScope(node).variableScope.block.type === "Program") {
                    hasSetupAwait = true;
                }
            },

            'Program:exit'(program) {
                for (const script of scripts) {
                    let highestSection = 0;
                    const contentEnd = script.endTag?.range[0] ?? script.range[1];
                    const statements = program.body.filter(function (statement) {
                        return (statement.range[0] >= script.startTag.range[1]
                            && statement.range[1] <= contentEnd);
                    });

                    if (script === setup && !hasSetupAwait) {
                        const options = statements.findIndex(function (statement) { return (isMacroCall(statement, "defineOptions")); });
                        const expose = statements.findIndex(function (statement) { return (isMacroCall(statement, "defineExpose")); });

                        if (options !== -1 && expose !== -1 && expose !== options + 1) {
                            context.report({
                                node: statements[expose],
                                messageId: "exposeAfterOptions",
                            });
                        }
                    }

                    const imports = statements.filter(function (statement) { return (statement.type === "ImportDeclaration"); });
                    const types = statements.filter(function (statement) { return (sectionOf(statement) === 1); });
                    const movable = new Set([...imports, ...types]);
                    const ordered = [...imports, ...types, ...statements.filter(function (statement) { return (!movable.has(statement)); })];
                    const newline = sourceCode.text.match(/\r\n|[\n\r\u2028\u2029]/u)?.[0] ?? "\n";
                    const canReorder = ordered.some(function (statement, index) { return (statement !== statements[index]); })
                        && !sourceCode
                            .getAllComments()
                            .some(function (comment) { return (comment.range[0] >= script.startTag.range[1] && comment.range[1] <= contentEnd); })
                            && statements.every(function (statement) {
                                const declaration = statement.declaration ?? statement;

                                return !statement.directive && (statement.type === "ImportDeclaration"
                                    || ["FunctionDeclaration", "ClassDeclaration", "TSInterfaceDeclaration"].includes(declaration.type)
                                    || sourceCode.getLastToken(statement).value === ";");
                            });
                    let offeredFix = false;

                    for (const statement of statements) {
                        if (statement.type === "EmptyStatement" || statement.range[0] < script.startTag.range[1]
                            || statement.range[1] > contentEnd) {
                            continue;
                        }

                        const section = sectionOf(statement);

                        if (section < highestSection) {
                            const fixable = canReorder && !offeredFix;

                            offeredFix = true;

                            context.report({
                                node: statement,
                                messageId: "order",
                                data: {
                                    section: sections[section],
                                    previous: sections[highestSection],
                                },

                                fix(fixer) {
                                    return fixable
                                        ? fixer.replaceTextRange(
                                                [statements[0].range[0], statements.at(-1).range[1]],
                                                ordered
                                                    .map(function (entry) { return (sourceCode.getText(entry)); })
                                                    .join(newline),
                                            )
                                        : null;
                                },
                            });
                        }

                        highestSection = Math.max(highestSection, section);
                    }
                }
            },
        };
    },
};
