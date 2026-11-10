// Component-level storage belongs in reactive(). Function/loop locals and
// imports are outside this rule. Exceptions require recognizable initializers;
// this is a syntax rule, not a TypeScript type-checker. Moving storage and its
// references is intentionally manual. Reuse the installed Vue HTML tag list.

import htmlElements from 'eslint-plugin-vue/dist/utils/html-elements.js';
import { findVariable, propertyName, resolveImport, unwrapExpression } from '#eslint/rules/shared/import-bindings.js';
import { propsMacroName } from '#eslint/rules/consumer/shared/vue-props.js';

const htmlTags = new Set(htmlElements.default);

function htmlType(type, sourceCode) {
    if (type?.type === 'TSUnionType') {
        const members = type.types.filter((member) => !['TSNullKeyword', 'TSUndefinedKeyword'].includes(member.type)
            && !(member.type === 'TSLiteralType' && member.literal.type === 'Literal' && member.literal.value === null));
        return members.length > 0 && members.every((member) => htmlType(member, sourceCode));
    }

    return type?.type === 'TSTypeReference' && type.typeName.type === 'Identifier'
        && /^HTML(?:[A-Z][A-Za-z]*)?Element$/u.test(type.typeName.name)
        && !findVariable(type.typeName, sourceCode)?.defs.length;
}

function htmlQuery(node, sourceCode) {
    const call = unwrapExpression(node);
    const callee = unwrapExpression(call?.callee);

    if (call?.type !== 'CallExpression' || callee?.type !== 'MemberExpression') return false;

    const owner = unwrapExpression(callee.object);
    if (owner?.type !== 'Identifier' || owner.name !== 'document' || findVariable(owner, sourceCode)?.defs.length) return false;

    const method = propertyName(callee);
    if (method === 'getElementById') return true;
    if (!['createElement', 'querySelector'].includes(method)) return false;

    const argument = call.arguments[0];
    return (argument?.type === 'Literal' && htmlTags.has(argument.value))
        || (method === 'querySelector' && htmlType(call.typeArguments?.params[0], sourceCode));
}

export default {
    meta: {
        type: 'suggestion',
        docs: { description: 'Require top-level Vue script variables to store state in reactive objects, except props, computed values, and recognizable HTML element references. Leave function and loop locals unrestricted.' },
        schema: [],
        messages: {
            storage: 'Move {{name}} into a reactive() object and update its references manually. Standalone top-level bindings are allowed only for reactive objects, computed values, props declarations, and HTML element references. Preserve initialization order and ref-dependent behavior.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const document = sourceCode.parserServices.getDocumentFragment?.();
        if (!document) return {};

        const scripts = document.children.filter((node) => node.type === 'VElement' && node.rawName === 'script');
        const templateRefs = new Map();

        function collectRefs(element, repeated = false) {
            if (element.type !== 'VElement') return;

            const attributes = element.startTag.attributes;
            const inLoop = repeated || attributes.some((attribute) => attribute.directive && attribute.key.name.name === 'for');
            const native = element.namespace === 'http://www.w3.org/1999/xhtml' && htmlTags.has(element.rawName)
                && !attributes.some((attribute) => (!attribute.directive && attribute.key.name === 'is')
                    || (attribute.directive && (attribute.key.name.name === 'is'
                        || (attribute.key.name.name === 'bind' && (!attribute.key.argument || attribute.key.argument.name === 'is')))));

            for (const attribute of attributes) {
                if (attribute.directive || attribute.key.name !== 'ref' || !attribute.value) continue;
                const name = attribute.value.value;
                templateRefs.set(name, (templateRefs.get(name) ?? true) && native && !inLoop);
            }

            for (const child of element.children) collectRefs(child, inLoop);
        }

        for (const element of document.children) {
            if (element.type === 'VElement' && element.rawName === 'template') collectRefs(element);
        }

        function allowed(declaration, script) {
            if (declaration.id.type !== 'Identifier') return false;

            const init = unwrapExpression(declaration.init);
            if (htmlQuery(init, sourceCode)) return true;
            if (init?.type !== 'CallExpression') return false;

            const binding = resolveImport(init.callee, sourceCode);
            if (binding?.source === 'vue') {
                if (['reactive', 'computed'].includes(binding.name)) return true;

                if (['ref', 'shallowRef', 'useTemplateRef'].includes(binding.name)) {
                    const name = binding.name === 'useTemplateRef' ? init.arguments[0]?.value : declaration.id.name;
                    // A known component or repeated ref is not a single HTML element,
                    // even if an explicit annotation claims otherwise.
                    if (templateRefs.has(name)) return templateRefs.get(name);
                    return htmlType(init.typeArguments?.params[0], sourceCode)
                        || (binding.name !== 'useTemplateRef' && htmlQuery(init.arguments[0], sourceCode));
                }
            }

            if (!script.startTag.attributes.some((attribute) => !attribute.directive && attribute.key.name === 'setup')) return false;

            const macro = propsMacroName(init.callee, sourceCode);
            if (macro === 'defineProps') return true;
            const argument = unwrapExpression(init.arguments[0]);
            return macro === 'withDefaults' && argument?.type === 'CallExpression'
                && propsMacroName(argument.callee, sourceCode) === 'defineProps';
        }

        return {
            VariableDeclaration(node) {
                const parent = node.parent.type === 'ExportNamedDeclaration' ? node.parent.parent : node.parent;
                if (parent.type !== 'Program') return;

                const script = scripts.find((element) => element.startTag.range[1] <= node.range[0]
                    && node.range[1] <= (element.endTag?.range[0] ?? element.range[1]));
                if (!script) return;

                for (const declaration of node.declarations) {
                    if (allowed(declaration, script)) continue;
                    context.report({
                        node: declaration.id,
                        messageId: 'storage',
                        data: { name: sourceCode.getText(declaration.id) },
                    });
                }
            },
        };
    },
};
