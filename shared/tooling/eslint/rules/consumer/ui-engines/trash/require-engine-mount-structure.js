import {unwrapScriptExpression as unwrap} from '#eslint/helpers/script-props.js';
import {createEngineConsumerHelpers} from '#eslint/rules/consumer/ui-engines/shared/consumer-engines.js';

export default {
    meta: {
        type: 'suggestion',
        docs: {description: 'Require engine creation in onMounted with a matching element guard as its first statement.'},
        schema: [],
        messages: {
            mounted: 'Create {{factory}}() inside a callback registered with Vue\'s onMounted(). Start that callback with an early-return guard for the element option.',
            element: 'Use an explicit identifier or property reference for {{factory}}()\'s element option so it can match the callback\'s first guard.',
            guard: 'Start the onMounted() callback with if (!{{element}}) return; before creating {{factory}}(). The guard must check the same reference as its element option.',
        },
    },

    create(context) {
        const source = context.sourceCode;
        const callbacks = new Set();
        const engines = [];
        const {getImport, getFactory, getCallback, isSameReference} = createEngineConsumerHelpers(source);

        function guardsElement(expression, element) {
            const node = unwrap(expression);

            if (node?.type === 'UnaryExpression' && node.operator === '!') {
                return isSameReference(node.argument, element);
            }

            return node?.type === 'LogicalExpression' && node.operator === '||'
                && (guardsElement(node.left, element) || guardsElement(node.right, element));
        }

        function validateEngine({node, factory}) {
            let callback = node.parent;

            while (callback && !['FunctionExpression', 'ArrowFunctionExpression', 'FunctionDeclaration'].includes(callback.type)) {
                callback = callback.parent;
            }

            if (!callbacks.has(callback) || callback.body.type !== 'BlockStatement') {
                context.report({node: node, messageId: 'mounted', data: {factory: factory}});
                return;
            }

            const options = unwrap(node.arguments[0]);
            const properties = options?.type === 'ObjectExpression' ? options.properties.filter((function (property) { return (property.type === 'Property'
                && property.kind === 'init' && !property.method && !property.computed
                && (property.key.name ?? property.key.value) === 'element'); })) : [];
            const element = properties.length === 1 ? unwrap(properties[0].value) : undefined;

            if (!element || !['Identifier', 'MemberExpression'].includes(element.type) || !isSameReference(element, element)
                || options.properties.some((function (property) { return (property.type === 'SpreadElement'); }))) {
                context.report({node: properties[0] ?? node, messageId: 'element', data: {factory: factory}});
                return;
            }

            const first = callback.body.body[0];
            const consequence = first?.consequent;
            const returned = consequence?.type === 'BlockStatement' && consequence.body.length === 1 ? consequence.body[0] : consequence;

            if (first?.type !== 'IfStatement' || first.alternate || returned?.type !== 'ReturnStatement'
                || returned.argument || first.range[1] > node.range[0] || !guardsElement(first.test, element)) {
                context.report({node: first ?? callback, messageId: 'guard', data: {factory: factory, element: source.getText(element)}});
            }
        }

        return {
            CallExpression(node) {
                const imported = getImport(node.callee);

                if (imported?.source === 'vue' && imported.name === 'onMounted') {
                    const callback = getCallback(node.arguments[0]);
                    if (callback) callbacks.add(callback);
                }

                const factory = getFactory(node.callee);

                if (factory) {
                    engines.push({node: node, factory: factory});
                }
            },

            'Program:exit'() {
                for (const engine of engines) validateEngine(engine);
            },
        };
    },
};
