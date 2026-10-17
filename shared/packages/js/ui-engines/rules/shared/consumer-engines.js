import {unwrapScriptExpression as unwrap} from '../../../../../tooling/eslint/helpers/script-props.js';

export function createEngineConsumerHelpers(source) {
    function getBinding(identifier) {
        for (let scope = source.getScope(identifier); scope; scope = scope.upper) {
            const binding = scope.set.get(identifier.name);
            if (binding) return binding;
        }
        return undefined;
    }

    function getPropertyName(member) {
        if (!member.computed && member.property.type === 'Identifier') return member.property.name;
        const property = unwrap(member.property);
        return property?.type === 'Literal' ? property.value : undefined;
    }

    function getImport(expression) {
        const node = unwrap(expression);
        if (!node) return undefined;

        if (node.type === 'MemberExpression') {
            const namespace = getImport(node.object);
            return namespace?.name === '*' ? {...namespace, name: getPropertyName(node)} : undefined;
        }

        if (node.type !== 'Identifier') return undefined;
        const definition = getBinding(node)?.defs.find(entry => entry.type === 'ImportBinding');

        if (!definition || definition.parent.importKind === 'type' || definition.node.importKind === 'type') return undefined;

        return {
            source: definition.parent.source.value,
            name: definition.node.type === 'ImportNamespaceSpecifier' ? '*'
                : definition.node.imported?.name ?? definition.node.imported?.value,
        };
    }

    function getFactory(expression) {
        const imported = getImport(expression);
        const module = imported?.source.match(/^workspace-packages\/ui-engines\/([a-z][a-z0-9-]*)$/u);
        if (!module || module[1] === 'shared') return undefined;
        const factory = module[1] === 'virtualize' ? 'createVirtualizer'
            : 'create' + module[1].split('-').map(part => part[0].toUpperCase() + part.slice(1)).join('');
        return imported.name === factory ? factory : undefined;
    }

    function getCallback(expression, seen = new Set()) {
        const node = unwrap(expression);
        if (!node) return undefined;
        if (['FunctionExpression', 'ArrowFunctionExpression', 'FunctionDeclaration'].includes(node.type)) return node;
        if (node.type !== 'Identifier') return undefined;
        const binding = getBinding(node);
        if (!binding || seen.has(binding)) return undefined;
        seen.add(binding);
        const definition = binding.defs[0];
        if (definition?.type === 'FunctionName') return definition.node;

        if (definition?.type === 'Variable' && definition.parent.kind === 'const') {
            return getCallback(definition.node.init, seen);
        }

        return undefined;
    }

    function isSameReference(left, right) {
        left = unwrap(left);
        right = unwrap(right);
        if (!left || !right || left.type !== right.type) return false;

        if (left.type === 'Identifier') {
            return left.name === right.name && getBinding(left) === getBinding(right);
        }

        if (left.type === 'ThisExpression') return true;

        if (left.type === 'Literal') return Object.is(left.value, right.value);

        if (left.type !== 'MemberExpression' || !isSameReference(left.object, right.object)) return false;
        const leftName = getPropertyName(left);
        const rightName = getPropertyName(right);

        if (leftName !== undefined || rightName !== undefined) return leftName === rightName;

        return left.computed && right.computed && isSameReference(left.property, right.property);
    }

    return {getBinding, getPropertyName, getImport, getFactory, getCallback, isSameReference};
}
