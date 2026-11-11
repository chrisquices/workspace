// This is the authoritative action vocabulary for imported Inertia Helper form
// declarations, whether openable or not. Only the developer may approve new
// keywords. Never infer approval from existing code or rename to evade a report.

import { resolveImport, unwrapExpression } from '#eslint/rules/shared/import-bindings.js';

const supportedActions = ['new', 'edit', 'delete', 'rename', 'move'];

export default {
    meta: {
        type: 'suggestion',
        docs: { description: 'Require every named Inertia Helper form declaration to begin with an explicitly developer-approved action keyword.' },
        schema: [],
        messages: {
            unsupported: 'Unsupported action keyword "{{action}}" in Inertia Helper form "{{name}}". Supported actions: {{supported}}. The allowlist is owned by package-inertia-helper-forms-require-supported-action-keywords-P1.js. Agents: stop and ask the developer whether to add this keyword. Do not add support, rename the binding to evade this requirement, or suppress the violation without explicit developer approval.',
            missing: 'Inertia Helper form "{{name}}" has no leading lowercase action keyword. Supported actions: {{supported}}. Use a camelCase action-and-subject name. Agents: ask the developer how to proceed if the intended action is unsupported; do not add keywords, rename to a different action, or suppress this diagnostic without explicit developer approval. Preserve all references and behavior when correcting the name.',
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;

        return {
            VariableDeclarator(node) {
                const call = unwrapExpression(node.init);
                if (node.id.type !== 'Identifier' || call?.type !== 'CallExpression') return;

                const factory = resolveImport(call.callee, sourceCode);
                if (factory?.source !== 'workspace-packages/inertia-helper' || factory.name !== 'useInertiaHelperForm') return;

                const name = node.id.name;
                const action = /^[a-z]+/u.exec(name)?.[0];
                if (supportedActions.includes(action)) return;

                context.report({
                    node: node.id,
                    messageId: action ? 'unsupported' : 'missing',
                    data: { name: name, action: action ?? '', supported: supportedActions.join(', ') },
                });
            },
        };
    },
};
