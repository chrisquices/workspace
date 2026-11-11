// Require explicit booleans without choosing defaults or guessing spread values.
import { createInertiaBindings } from '#eslint/rules/consumer/shared/inertia-bindings.js';
import { propertyName, resolveImport, unwrapExpression } from '#eslint/rules/shared/import-bindings.js';

export default {
    meta: {
        type: 'problem',
        docs: { description: 'Require inline Inertia Helper config with explicit openable and minimumLoading boolean literals that cannot be overridden by later unknown properties.' },
        schema: [],
        messages: {
            config: 'Declare an explicit inline config object in useInertiaHelperForm with openable and minimumLoading each set to true or false. Preserve existing behavior; choose these values deliberately rather than guessing defaults.',
            missing: 'Set {{option}} explicitly to true or false in this Inertia Helper config. Preserve the intended behavior; do not infer a default.',
            boolean: 'Set {{option}} to an explicit true or false literal in this Inertia Helper config and ensure no later spread or unknown computed key can override it. Preserve the intended behavior.',
        },
    },
    create(context) {
        const sourceCode = context.sourceCode;
        const bindings = createInertiaBindings(sourceCode);
        const reported = new WeakSet();

        return {
            CallExpression(node) {
                const factory = resolveImport(node.callee, sourceCode);
                if (factory?.source !== 'workspace-packages/inertia-helper' || factory.name !== 'useInertiaHelperForm') return;

                const argument = unwrapExpression(node.arguments[0]);
                const configs = node.arguments.length === 1 && argument?.type === 'ObjectExpression'
                    ? bindings.objectProperty(argument, 'config') : [];
                if (configs.length !== 1 || unwrapExpression(configs[0].expression)?.type !== 'ObjectExpression') {
                    context.report({ node: node, messageId: 'config' });
                    return;
                }

                const config = unwrapExpression(configs[0].expression);
                if (reported.has(config)) return;
                reported.add(config);

                for (const option of ['openable', 'minimumLoading']) {
                    let property;
                    let overridden = false;
                    for (const entry of config.properties.toReversed()) {
                        if (entry.type === 'SpreadElement' || propertyName(entry) === null) {
                            overridden = true;
                            continue;
                        }
                        if (propertyName(entry) === option) {
                            property = entry;
                            break;
                        }
                    }
                    if (!property) {
                        context.report({ node: config, messageId: 'missing', data: { option: option } });
                        continue;
                    }
                    const value = unwrapExpression(property.value);
                    if (overridden || property.kind !== 'init' || property.method
                        || value?.type !== 'Literal' || typeof value.value !== 'boolean') {
                        context.report({ node: property, messageId: 'boolean', data: { option: option } });
                    }
                }
            },
        };
    },
};
