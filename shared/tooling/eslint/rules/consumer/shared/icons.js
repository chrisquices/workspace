import {matchesComponent} from '#eslint/helpers/element-structure.js';

const lucideSources = new Set(['@lucide/vue', 'lucide-vue-next']);

export function importedIcons(program) {
    const names = new Set();
    const namespaces = new Set();

    for (const statement of program.body) {
        if (statement.type !== 'ImportDeclaration' || statement.importKind === 'type'
            || !lucideSources.has(statement.source.value)) continue;

        for (const specifier of statement.specifiers) {
            if (specifier.importKind === 'type') continue;

            if (specifier.type === 'ImportNamespaceSpecifier') {
                namespaces.add(specifier.local.name);
            }

            if (specifier.type === 'ImportSpecifier'
                && !['createLucideIcon', 'icons'].includes(specifier.imported.name ?? specifier.imported.value)) {
                names.add(specifier.local.name);
            }
        }
    }

    return {names: names, namespaces: namespaces};
}

export function hasIcon(label, icons) {
    const pending = [...label.children];
    for (const node of pending) {
        if (node.type !== 'VElement' || matchesComponent(node, label.rawName)) {
            continue;
        }

        if ([...icons.names].some((function (name) { return (matchesComponent(node, name)); }))) {
            return true;
        }

        const [namespace, member, extra] = node.rawName.split('.');

        if (icons.namespaces.has(namespace) && member && !extra
            && !['createLucideIcon', 'icons'].includes(member)) return true;

        // Dynamic bindings are accepted syntactically; their runtime component cannot be proven here.
        if (node.rawName === 'component' && node.startTag.attributes.some((function (attribute) { return (attribute.directive
            && attribute.key.name.name === 'bind' && attribute.key.argument?.type === 'VIdentifier'
            && attribute.key.argument.name === 'is' && attribute.value?.expression); }))) return true;

        pending.push(...node.children);
    }

    return false;
}
