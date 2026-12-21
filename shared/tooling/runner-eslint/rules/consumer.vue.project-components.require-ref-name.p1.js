import vueUtils from 'eslint-plugin-vue/dist/utils/index.js';
import { componentRefName, matchesComponentRef } from '#eslint/helpers/component-ref-name.js';
import { getModuleScope } from '#eslint/helpers/get-module-scope.js';
import { isProjectVueComponent } from '#eslint/helpers/get-imported-vue-component-roots.js';

function conditionalBranches(element) {
    const branches = new Map();
    const utils = vueUtils.default;
    for (let branch = element; branch?.type === 'VElement'; branch = branch.parent) {
        let first = branch;
        while (first && (utils.hasDirective(first, 'else-if') || utils.hasDirective(first, 'else'))) {
            first = utils.prevSibling(first);
        }
        if (first && utils.hasDirective(first, 'if')) branches.set(first, branch);
    }
    return branches;
}

export default {
    meta: {
        type: 'suggestion',
        description: 'Name project-local component refs in camelCase, with an optional PascalCase suffix for distinct instances.',
        includeInReadme: true,
        fixable: 'code',
        schema: [],
        messages: {
            name: 'Use "{{expected}}" or append a PascalCase suffix for this <{{tag}}> instance. Update references to the old key.',
            duplicate: 'Give this <{{tag}}> a distinct ref. Another instance uses "{{name}}".',
        },
    },

    create(context) {
        const source = context.sourceCode;
        const services = source.parserServices;
        const template = source.ast.templateBody;
        if (!template) return {};

        const bindings = getModuleScope(source).set;
        const lookupKeys = [];
        const refs = [];
        let unsafeLookup = false;
        const scripts = services.getDocumentFragment().children.filter((node) => node.type === 'VElement' && node.name === 'script');
        const setupOnly = scripts.every((script) => script.startTag.attributes.some((attr) => attr.key.name === 'setup')
            && !script.startTag.attributes.some((attr) => attr.key.name === 'src'));

        // Resolve the actual Vue import, including aliases. An indirect or dynamic
        // lookup can refer to either side of a rename.
        for (const variable of bindings.values()) {
            const definition = variable.defs[0];
            if (definition?.parent?.source?.value !== 'vue') continue;
            const specifier = definition.node;
            if (specifier.type === 'ImportNamespaceSpecifier') unsafeLookup = true;
            if (specifier.imported?.name !== 'useTemplateRef') continue;
            for (const reference of variable.references) {
                const id = reference.identifier;
                const call = id.parent;
                const key = call?.arguments?.[0];
                if (call?.type === 'CallExpression' && call.callee === id && key?.type === 'Literal' && typeof key.value === 'string') {
                    lookupKeys.push(key);
                } else {
                    unsafeLookup = true;
                }
            }
        }

        function report({ value, name, expected, tag, branches }) {
            if (!expected) return;
            if (refs.some((other) => other.value !== value && other.name === name
                && ![...branches].some(([first, branch]) => other.branches.has(first) && other.branches.get(first) !== branch))) {
                context.report({ node: value, messageId: 'duplicate', data: { name, tag } });
                return;
            }
            if (matchesComponentRef(name, expected)) return;
            context.report({
                node: value,
                messageId: 'name',
                data: { expected, tag },
                fix(fixer) {
                    if (!setupOnly || unsafeLookup || !/^[a-z_$][\w$]*$/u.test(expected)) return null;
                    if (refs.some((other) => other.value !== value && (other.name === name
                        || other.name === expected || other.expected === expected))) return null;
                    if (lookupKeys.some((key) => key.value === expected)) return null;
                    const keys = lookupKeys.filter((key) => key.value === name);
                    // A setup binding with the old name can be a legacy implicit ref.
                    for (const bindingName of [name, expected]) {
                        const binding = bindings.get(bindingName);
                        if (binding && !keys.some((key) => key.parent.parent === binding.defs[0]?.node
                            && key.parent.parent.init === key.parent)) return null;
                    }

                    const edits = [];
                    for (const node of [value, ...keys]) {
                        const raw = source.getText(node);
                        const quote = raw[0];
                        if (quote === '"' || quote === "'" || (node.type === 'TemplateLiteral' && quote === '`')) {
                            edits.push(fixer.replaceText(node, quote + expected + quote));
                        } else if (node.type === 'VLiteral') {
                            edits.push(fixer.replaceText(node, expected));
                        } else {
                            // A bound literal can use HTML entities as its delimiters.
                            return null;
                        }
                    }
                    return edits;
                },
            });
        }

        const readsRefs = {
            'Identifier[name=/^(?:\\$refs|refs)$/], Literal[value=/^(?:\\$refs|refs)$/]'() {
                unsafeLookup = true;
            },
        };

        return services.defineTemplateBodyVisitor({
            ...readsRefs,
            VAttribute(attr) {
                let value = attr.value;
                if (attr.directive) {
                    if (attr.key.name.name !== 'bind') return;
                    const argument = attr.key.argument;
                    if (argument?.type === 'VIdentifier' && argument.name !== 'ref') return;
                    value = attr.value?.expression;
                    if (argument?.name !== 'ref' || !(value?.type === 'Literal' && typeof value.value === 'string'
                        || value?.type === 'TemplateLiteral' && !value.expressions.length)) {
                        unsafeLookup = true;
                        return;
                    }
                } else if (attr.key.name !== 'ref' || !value) return;

                const element = attr.parent.parent;
                const tag = element.rawName;
                const expected = isProjectVueComponent(context, element) ? componentRefName(tag) : null;
                const name = value.type === 'TemplateLiteral' ? value.quasis[0].value.cooked : value.value;
                refs.push({ value, name, expected, tag, branches: conditionalBranches(element) });
            },
            'VElement:exit'(element) {
                if (element === template) refs.forEach(report);
            },
        }, readsRefs);
    },
};
