import {unwrap, propertyName} from './error-reporter.js';

export function getConfigBindingFields(pattern, prefix = []) {
    const fields = [];
    for (const property of pattern.properties) {
        if (property.type !== 'Property') {
            fields.push({property, path: prefix, value: property, defaulted: false});
            continue;
        }
        const name = property.computed ? property.key.type === 'Literal' ? property.key.value : null
            : property.key.name ?? property.key.value;
        const path = [...prefix, name];
        const defaulted = property.value.type === 'AssignmentPattern';
        const value = defaulted ? property.value.left : property.value;
        if (value.type === 'ObjectPattern') fields.push(...getConfigBindingFields(value, path));
        else fields.push({property, path, value, defaulted});
    }
    return fields;
}

export function createConfigReferences(context, engine) {
    const source = context.sourceCode;
    const config = source.getScope(engine).set.get('config');
    const paths = new Map();
    const nodes = [];
    if (config) paths.set(config, []);

    function binding(identifier) {
        let scope = source.getScope(identifier);
        while (scope) {
            const variable = scope.set.get(identifier.name);
            if (variable) return variable;
            scope = scope.upper;
        }
        return null;
    }

    function getPath(expression) {
        expression = unwrap(expression);
        if (expression?.type === 'Identifier') return paths.get(binding(expression)) ?? null;
        if (expression?.type !== 'MemberExpression') return null;
        const parent = getPath(expression.object);
        const key = propertyName(expression);
        return parent && typeof key === 'string' ? [...parent, key] : null;
    }

    function collect(node) {
        nodes.push(node);
        for (const key of source.visitorKeys[node.type] ?? []) {
            const children = node[key];
            if (Array.isArray(children)) {
                for (const child of children) if (child?.type) collect(child);
            } else if (children?.type) collect(children);
        }
    }

    function assign(pattern, path) {
        if (pattern.type === 'AssignmentPattern') return assign(pattern.left, path);
        if (pattern.type === 'Identifier') {
            const variable = binding(pattern);
            if (!variable || paths.has(variable)) return false;
            paths.set(variable, path);
            return true;
        }
        if (pattern.type !== 'ObjectPattern') return false;
        let changed = false;
        for (const property of pattern.properties) {
            if (property.type !== 'Property') continue;
            const key = property.computed ? property.key.type === 'Literal' ? property.key.value : null : property.key.name ?? property.key.value;
            if (typeof key === 'string') changed = assign(property.value, [...path, key]) || changed;
        }
        return changed;
    }

    collect(engine.body);
    let changed;
    do {
        changed = false;
        for (const node of nodes) {
            const target = node.type === 'VariableDeclarator' ? node.id
                : node.type === 'AssignmentExpression' && node.operator === '=' ? node.left : null;
            if (!target) continue;
            const path = getPath(node.type === 'VariableDeclarator' ? node.init : node.right);
            if (path) changed = assign(target, path) || changed;
        }
    } while (changed);

    return {getPath, nodes, paths};
}
