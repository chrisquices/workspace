import {camelize, capitalize, isHTMLTag, isMathMLTag, isSVGTag} from '@vue/shared';
import {matchesComponent} from '#eslint/helpers/ui-structure.js';
import {resolveImport, templateVariable} from '#eslint/rules/shared/import-bindings.js';

const lucideSources = new Set(['@lucide/vue', 'lucide-vue-next']);
const nonIconExports = new Set(['createLucideIcon', 'icons']);

// Resolve the actual template binding so aliased imports and namespaces work,
// while local components and scoped bindings with the same name stay distinct.
export function isImportedIcon(node, sourceCode) {
    if (isHTMLTag(node.rawName) || isSVGTag(node.rawName) || isMathMLTag(node.rawName)) {
        return false;
    }

    const [tag, member, extra] = node.rawName.split('.');

    if (extra) {
        return false;
    }

    const normalized = camelize(tag);

    for (const name of new Set([tag, normalized, capitalize(normalized)])) {
        const variable = templateVariable(name, node, sourceCode);

        if (!variable) {
            continue;
        }

        const binding = resolveImport(variable.identifiers?.[0], sourceCode);

        if (!lucideSources.has(binding?.source)) {
            return false;
        }

        if (member && binding.name !== '*') {
            return false;
        }

        const icon = member ?? binding.name;

        return icon !== '*' && icon !== 'default' && !nonIconExports.has(icon);
    }

    return false;
}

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
                && !nonIconExports.has(specifier.imported.name ?? specifier.imported.value)) {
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
            && !nonIconExports.has(member)) return true;

        // Dynamic bindings are accepted syntactically; their runtime component cannot be proven here.
        if (node.rawName === 'component' && node.startTag.attributes.some((function (attribute) { return (attribute.directive
            && attribute.key.name.name === 'bind' && attribute.key.argument?.type === 'VIdentifier'
            && attribute.key.argument.name === 'is' && attribute.value?.expression); }))) return true;

        pending.push(...node.children);
    }

    return false;
}
