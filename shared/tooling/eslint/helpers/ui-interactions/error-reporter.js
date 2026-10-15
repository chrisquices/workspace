import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const sharedCore = fileURLToPath(new URL('../../../../packages-js/ui-interactions/src/shared/core.ts', import.meta.url));

export function unwrap(node) {
    while (node && ['TSAsExpression', 'TSTypeAssertion', 'TSNonNullExpression', 'TSSatisfiesExpression', 'ChainExpression'].includes(node.type)) node = node.expression;
    return node;
}

export function propertyName(node) {
    return node.computed ? node.property.type === 'Literal' ? node.property.value : null : node.property.name;
}

export function createErrorReporterHelpers(context) {
    const source = context.sourceCode;
    function binding(identifier) {
        let scope = source.getScope(identifier);
        while (scope) {
            const variable = scope.set.get(identifier.name);
            if (variable) return variable;
            scope = scope.upper;
        }
        return null;
    }

    function isSharedFactory(callee) {
        callee = unwrap(callee);
        const identifier = callee.type === 'Identifier' ? callee
            : callee.type === 'MemberExpression' && propertyName(callee) === 'createErrorReporter' ? unwrap(callee.object) : null;
        if (identifier?.type !== 'Identifier') return false;
        const definition = binding(identifier)?.defs[0];
        if (definition?.type !== 'ImportBinding') return false;
        const specifier = definition.node;
        const declaration = specifier.parent;
        if (declaration.importKind === 'type' || specifier.importKind === 'type') return false;
        const path = declaration.source.value;
        const shared = path === 'workspace-packages/ui-interactions/shared/core'
            || (path.startsWith('.') && [sharedCore, sharedCore.slice(0, -3), sharedCore.slice(0, -3) + '.js']
                .includes(resolve(dirname(context.filename), path)));
        if (!shared) return false;
        return callee.type === 'Identifier'
            ? specifier.type === 'ImportSpecifier' && (specifier.imported.name ?? specifier.imported.value) === 'createErrorReporter'
            : specifier.type === 'ImportNamespaceSpecifier';
    }

    return {binding, isSharedFactory};
}
