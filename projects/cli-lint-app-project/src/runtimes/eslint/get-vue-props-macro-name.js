import { resolveImportOrigin } from "#eslint/resolve-import-origin.js";
import { resolveVariableBinding } from "#eslint/resolve-variable-binding.js";
import { unwrapExpression } from "#eslint/unwrap-expression.js";

const macroNames = new Set(["defineProps", "withDefaults"]);

export function getVuePropsMacroName(expression, sourceCode) {
    const callee = unwrapExpression(expression);

    if (callee?.type === "Identifier" && macroNames.has(callee.name) && !resolveVariableBinding(callee, sourceCode)?.defs.length) {
        return callee.name;
    }

    const binding = resolveImportOrigin(callee, sourceCode);

    return binding?.source === "vue" && macroNames.has(binding.name) ? binding.name : null;
}
