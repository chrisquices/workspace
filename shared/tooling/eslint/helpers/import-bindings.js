export function unwrapExpression(node) {
    while (node && [
        'ChainExpression',
        'TSAsExpression',
        'TSTypeAssertion',
        'TSNonNullExpression',
        'TSSatisfiesExpression',
        'TSInstantiationExpression',
    ].includes(node.type)) {
        node = node.expression;
    }

    return node;
}

export function propertyName(node) {
    const key = ['MemberExpression', 'JSXMemberExpression'].includes(node.type) ? node.property : node.key;

    if (!node.computed && ['Identifier', 'JSXIdentifier'].includes(key?.type)) {
        return key.name;
    }

    if (key?.type === 'Literal' && typeof key.value === 'string') {
        return key.value;
    }

    if (key?.type === 'TemplateLiteral' && key.expressions.length === 0) {
        return key.quasis[0].value.cooked;
    }

    return null;
}

export function moduleScope(sourceCode) {
    return sourceCode.scopeManager.acquire(sourceCode.ast, true) ?? sourceCode.getScope(sourceCode.ast);
}

export function findVariable(node, sourceCode) {
    const container = sourceCode.getAncestors(node).findLast(function (ancestor) {
        return ancestor.type === 'VExpressionContainer';
    });
    let scope = sourceCode.getScope(node);

    if (container) {
        const reference = container.references.find(function (entry) {
            return entry.id === node;
        });

        if (!reference || reference.variable) {
            return reference?.variable ?? null;
        }

        scope = moduleScope(sourceCode);
    }

    while (scope && !scope.set.has(node.name)) {
        scope = scope.upper;
    }

    return scope?.set.get(node.name) ?? null;
}

export function templateVariable(name, element, sourceCode) {
    for (let current = element; current?.type === 'VElement'; current = current.parent) {
        const variable = current.variables.find(function (entry) {
            return entry.id.name === name && (current !== element || entry.kind !== 'scope');
        });

        if (variable) {
            return variable;
        }
    }

    return moduleScope(sourceCode).set.get(name) ?? null;
}

export function constantValue(expression, sourceCode) {
    const node = unwrapExpression(expression);

    if (!node || !['Identifier', 'JSXIdentifier'].includes(node.type)) {
        return null;
    }

    const variable = findVariable(node, sourceCode);
    const definition = variable?.defs?.find(function (entry) {
        return entry.type === 'Variable';
    });

    if (!definition?.node.init || definition.node.id.type !== 'Identifier' || variable.references.some(function (reference) {
        return reference.isWrite() && !reference.init;
    })) {
        return null;
    }

    return { variable: variable, expression: definition.node.init };
}

export function resolveImport(expression, sourceCode, seen = new Set()) {
    const node = unwrapExpression(expression);

    if (node && ['Identifier', 'JSXIdentifier'].includes(node.type)) {
        const definition = findVariable(node, sourceCode)?.defs?.find(function (entry) {
            return entry.type === 'ImportBinding';
        });

        if (!definition) {
            const constant = constantValue(node, sourceCode);

            if (constant && !seen.has(constant.variable)) {
                return resolveImport(constant.expression, sourceCode, new Set([...seen, constant.variable]));
            }

            return null;
        }

        if (definition.node.importKind === 'type' || definition.parent.importKind === 'type') {
            return null;
        }

        const specifier = definition.node;
        let name = 'default';

        if (specifier.type === 'ImportSpecifier') {
            name = specifier.imported.name ?? specifier.imported.value;
        } else if (specifier.type === 'ImportNamespaceSpecifier') {
            name = '*';
        }

        return { source: definition.parent.source.value, name: name };
    }

    if (node && ['MemberExpression', 'JSXMemberExpression'].includes(node.type)) {
        const owner = resolveImport(node.object, sourceCode, seen);

        if (owner?.name === '*') {
            return { source: owner.source, name: propertyName(node) };
        }
    }

    return null;
}
