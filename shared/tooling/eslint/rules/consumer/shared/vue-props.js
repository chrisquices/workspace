import { findVariable, resolveImport, unwrapExpression } from '#eslint/rules/shared/import-bindings.js';

const macroNames = new Set(['defineProps', 'withDefaults']);

export function propsMacroName(expression, sourceCode) {
    const callee = unwrapExpression(expression);

    if (callee?.type === 'Identifier' && macroNames.has(callee.name) && !findVariable(callee, sourceCode)?.defs.length) {
        return callee.name;
    }

    const binding = resolveImport(callee, sourceCode);

    return binding?.source === 'vue' && macroNames.has(binding.name) ? binding.name : null;
}

export function propsDeclaration(node) {
    const declaration = node.parent;

    return declaration?.type === 'VariableDeclarator' && declaration.init === node ? declaration : null;
}

export function propsType(node) {
    const types = node.typeArguments?.params ?? [];

    return types.length === 1 && types[0].type === 'TSTypeLiteral' ? types[0] : null;
}

export function createVuePropsVisitor(context, handlers) {
    const sourceCode = context.sourceCode;
    const document = sourceCode.parserServices.getDocumentFragment?.();
    const scripts = document?.children.filter(function (node) {
        return node.type === 'VElement' && node.rawName === 'script' && node.endTag
            && node.startTag.attributes.some(function (attribute) {
                return !attribute.directive && attribute.key.name === 'setup';
            });
    }) ?? [];

    if (scripts.length === 0) {
        return {};
    }

    return {
        CallExpression(node) {
            if (!scripts.some(function (script) {
                return script.startTag.range[1] <= node.range[0] && node.range[1] <= script.endTag.range[0];
            })) {
                return;
            }

            const name = propsMacroName(node.callee, sourceCode);

            if (name === 'withDefaults') {
                handlers.withDefaults?.(node);
                return;
            }

            if (name !== 'defineProps') {
                return;
            }

            handlers.defineProps?.(node);
        },
    };
}
