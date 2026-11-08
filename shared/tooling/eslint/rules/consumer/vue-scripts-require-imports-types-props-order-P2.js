
// Order statements independently inside each Vue script block as imports,
// types/interfaces, defineProps, then remaining statements. Sections may be absent.
// Keep declarations and their comments together when correcting the order manually.
// Review initialization dependencies and side effects before moving executable code.

import { propsMacroName } from '#eslint/rules/consumer/shared/vue-props.js';
import { unwrapExpression } from '#eslint/rules/shared/import-bindings.js';

const sections = ['imports', 'types/interfaces', 'defineProps', 'other statements'];

export default {
    meta: {
        type: 'suggestion',
        docs: { description: 'Require imports, types/interfaces, and defineProps before remaining statements independently in each Vue script block.' },
        schema: [],
        messages: {
            order: 'Move {{section}} before {{previous}} in this script block. The required order is imports, types/interfaces, defineProps, then other statements. Keep comments attached and review initialization dependencies and side effects before reordering manually.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const document = sourceCode.parserServices.getDocumentFragment?.();

        if (!document) {
            return {};
        }

        const scripts = document.children.filter(function (node) {
            return node.type === 'VElement' && node.rawName === 'script';
        });

        function isPropsExpression(expression) {
            const node = unwrapExpression(expression);

            if (node?.type !== 'CallExpression') {
                return false;
            }

            const name = propsMacroName(node.callee, sourceCode);

            return name === 'defineProps' || (name === 'withDefaults' && isPropsExpression(node.arguments[0]));
        }

        function sectionOf(statement) {
            const node = ['ExportNamedDeclaration', 'ExportDefaultDeclaration'].includes(statement.type) && statement.declaration
                ? statement.declaration : statement;

            if (['ImportDeclaration', 'TSImportEqualsDeclaration'].includes(node.type)) {
                return 0;
            }

            const typeExport = node.exportKind === 'type' || (node.type === 'ExportNamedDeclaration'
                && node.specifiers.length > 0 && node.specifiers.every(function (specifier) {
                    return specifier.exportKind === 'type';
                }));

            if (['TSTypeAliasDeclaration', 'TSInterfaceDeclaration'].includes(node.type) || typeExport) {
                return 1;
            }

            if ((node.type === 'ExpressionStatement' && isPropsExpression(node.expression))
                || (node.type === 'VariableDeclaration' && node.declarations.some(function (declaration) {
                    return isPropsExpression(declaration.init);
                }))) {
                return 2;
            }

            return 3;
        }

        return {
            'Program:exit'(program) {
                for (const script of scripts) {
                    let highestSection = 0;
                    const contentEnd = script.endTag?.range[0] ?? script.range[1];

                    for (const statement of program.body) {
                        if (statement.type === 'EmptyStatement' || statement.range[0] < script.startTag.range[1]
                            || statement.range[1] > contentEnd) {
                            continue;
                        }

                        const section = sectionOf(statement);

                        if (section < highestSection) {
                            context.report({
                                node: statement,
                                messageId: 'order',
                                data: { section: sections[section], previous: sections[highestSection] },
                            });
                        }

                        highestSection = Math.max(highestSection, section);
                    }
                }
            },
        };
    },
};
