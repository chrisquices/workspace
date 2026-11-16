// Join a single identifier declaration through its inline props type opening.
// Keep destructuring, other declarators, and line-sensitive comments manual.

import { createVuePropsVisitor, propsDeclaration, propsType, propsWhitespaceEdits } from '#eslint/rules/consumer/shared/vue-props.js';

export default {
    meta: {
        type: 'layout',
        description: 'Keep the props declaration through its opening type brace on one line.',
        includeInReadme: false,
        fixable: 'whitespace',
        schema: [],
        messages: {
            opening: 'Put the variable declaration, defineProps call, and opening type brace on the same line, as in const props = defineProps<{. Preserve comments when adjusting the layout.',
            manual: 'Put this declaration through its opening type brace on one line manually. Preserve destructuring, other declarators, comments, multiline literals, and the targets of ESLint or TypeScript line directives.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;

        return createVuePropsVisitor(context, {
            defineProps(node) {
                const statement = propsDeclaration(node)?.parent;
                const type = propsType(node);

                if (statement && type && statement.loc.start.line !== type.loc.start.line) {
                    const simple = statement.type === 'VariableDeclaration' && statement.declarations.length === 1
                        && statement.declarations[0].id.type === 'Identifier';
                    const edits = simple
                        ? propsWhitespaceEdits(sourceCode, sourceCode.getFirstToken(statement), sourceCode.getFirstToken(type), ' ') : null;

                    context.report({
                        node: node,
                        messageId: edits ? 'opening' : 'manual',
                        fix(fixer) {
                            return edits?.map(function (edit) {
                                return fixer.replaceTextRange(edit.range, edit.text);
                            }) ?? null;
                        },
                    });
                }
            },
        });
    },
};
