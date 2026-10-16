import {createScopedBindingResolver, propertyName} from '../../helpers/inertia-request.js';
import {unwrapScriptExpression} from '../../helpers/script-props.js';

export default {
    meta: {
        type: 'suggestion',
        docs: {description: 'Disallow arrow functions except Vue computed getters and setters.'},
        schema: [],
        messages: {
            forbidden: 'Use an ordinary function instead of an arrow function. Preserve its return value and any captured lexical bindings.',
        },
    },

    create(context) {
        const {imported} = createScopedBindingResolver(context.sourceCode);
        const computedCallbacks = new WeakSet();

        return {
            CallExpression(node) {
                const binding = imported(node.callee);

                if (binding?.source !== 'vue' || binding.name !== 'computed') return;

                const argument = unwrapScriptExpression(node.arguments[0]);

                if (argument?.type === 'ArrowFunctionExpression') {
                    computedCallbacks.add(argument);
                    return;
                }

                if (argument?.type !== 'ObjectExpression') return;

                for (const property of argument.properties) {
                    if (property.type !== 'Property' || property.kind !== 'init'
                        || !['get', 'set'].includes(propertyName(property))) continue;

                    const callback = unwrapScriptExpression(property.value);

                    if (callback?.type === 'ArrowFunctionExpression') computedCallbacks.add(callback);
                }
            },
            ArrowFunctionExpression(node) {
                if (computedCallbacks.has(node)) return;

                context.report({node, messageId: 'forbidden'});
            },
        };
    },
};
