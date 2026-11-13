// Separate the defineEmits declaration even when neighboring statements
// are also const declarations. Unrelated local functions are not Vue macros.
import {findVariable, resolveImport, unwrapExpression} from '#eslint/rules/shared/import-bindings.js';
import {createVueScriptSpacingVisitor} from '#eslint/rules/shared/vue-script-spacing.js';

export default {
    meta: {
        type: 'layout',
        docs: {description: 'Require blank lines around top-level const defineEmits declarations in Vue script setup, without padding script tag boundaries.'},
        fixable: 'whitespace',
        schema: [],
        messages: {
            spacing: 'Add a blank line {{position}} this const emit declaration. Preserve attached comments and do not add padding against script tags.',
            manual: 'Add a blank line {{position}} this const emit declaration manually, preserving line-sensitive directives and their target statements.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;

        return createVueScriptSpacingVisitor(context, (statement) => {
            if (statement.type !== 'VariableDeclaration' || statement.kind !== 'const') return false;
            return statement.declarations.some((declaration) => {
                const call = unwrapExpression(declaration.init);
                if (call?.type !== 'CallExpression' || call.optional) return false;
                const callee = unwrapExpression(call.callee);
                if (callee?.type === 'Identifier' && callee.name === 'defineEmits' && !findVariable(callee, sourceCode)?.defs.length) return true;
                const binding = resolveImport(callee, sourceCode);
                return binding?.source === 'vue' && binding.name === 'defineEmits';
            });
        });
    },
};
