// Separate defineProps declarations from every neighboring statement,
// including other const declarations. Keep withDefaults part of the same declaration.
import {propsMacroName} from '#eslint/rules/consumer/shared/vue-props.js';
import {unwrapExpression} from '#eslint/rules/shared/import-bindings.js';
import {createVueScriptSpacingVisitor} from '#eslint/rules/shared/vue-script-spacing.js';

export default {
    meta: {
        type: 'layout',
        docs: {description: 'Require blank lines around top-level const defineProps declarations in Vue script setup, without padding script tag boundaries.'},
        fixable: 'whitespace',
        schema: [],
        messages: {
            spacing: 'Add a blank line {{position}} this const props declaration. Preserve attached comments and do not add padding against script tags.',
            manual: 'Add a blank line {{position}} this const props declaration manually, preserving line-sensitive directives and their target statements.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;

        return createVueScriptSpacingVisitor(context, (statement) => {
            if (statement.type !== 'VariableDeclaration' || statement.kind !== 'const') return false;
            return statement.declarations.some((declaration) => {
                let call = unwrapExpression(declaration.init);
                if (call?.type !== 'CallExpression' || call.optional) return false;
                if (propsMacroName(call.callee, sourceCode) === 'withDefaults') call = unwrapExpression(call.arguments[0]);
                return call?.type === 'CallExpression' && !call.optional && propsMacroName(call.callee, sourceCode) === 'defineProps';
            });
        });
    },
};
