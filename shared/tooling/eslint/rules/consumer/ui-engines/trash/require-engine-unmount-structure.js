import {unwrapScriptExpression as unwrap} from '#eslint/helpers/script-props.js';
import {createEngineConsumerHelpers} from '#eslint/rules/consumer/ui-engines/shared/consumer-engines.js';

export default {
    meta: {
        type: 'suggestion',
        docs: {description: 'Require matching onBeforeUnmount cleanup that destroys each engine and immediately clears its reference.'},
        schema: [],
        messages: {
            reference: 'Assign the result of {{factory}}() to an engine reference shared with its onBeforeUnmount() cleanup.',
            cleanup: 'Register onBeforeUnmount() cleanup for {{engine}}. Call {{engine}}?.destroy(), then immediately assign {{engine}} = null. Custom code may appear before or after this pair.',
        },
    },

    create(context) {
        const source = context.sourceCode;
        const {getImport, getFactory, getCallback, getPropertyName, isSameReference} = createEngineConsumerHelpers(source);
        const callbacks = new Set();
        const engines = [];

        function getEngineReference(node) {
            let expression = node;

            while (expression.parent && unwrap(expression.parent) === node) expression = expression.parent;

            const parent = expression.parent;

            if (parent?.type === 'AssignmentExpression' && parent.operator === '=' && parent.right === expression) {
                return unwrap(parent.left);
            }

            if (parent?.type === 'VariableDeclarator' && parent.init === expression) {
                return unwrap(parent.id);
            }

            return undefined;
        }

        function isCleanupPair(first, second, engine) {
            const call = first?.type === 'ExpressionStatement' ? unwrap(first.expression) : undefined;
            const callee = call?.type === 'CallExpression' ? unwrap(call.callee) : undefined;
            const assignment = second?.type === 'ExpressionStatement' ? unwrap(second.expression) : undefined;

            return callee?.type === 'MemberExpression' && callee.optional && !call.optional && call.arguments.length === 0
                && getPropertyName(callee) === 'destroy' && isSameReference(callee.object, engine)
                && assignment?.type === 'AssignmentExpression' && assignment.operator === '='
                && isSameReference(assignment.left, engine)
                && unwrap(assignment.right)?.type === 'Literal' && unwrap(assignment.right).value === null;
        }

        function validateEngine({node, factory}) {
            const engine = getEngineReference(node);

            if (!engine || !['Identifier', 'MemberExpression'].includes(engine.type) || !isSameReference(engine, engine)) {
                context.report({node: node, messageId: 'reference', data: {factory: factory}});
                return;
            }

            for (const callback of callbacks) {
                if (callback.body.type !== 'BlockStatement') {
                    continue;
                }

                const statements = callback.body.body;

                if (statements.some((function (statement, index) { return (isCleanupPair(statement, statements[index + 1], engine)); }))) {
                    return;
                }
            }

            context.report({node: node, messageId: 'cleanup', data: {engine: source.getText(engine)}});
        }

        return {
            CallExpression(node) {
                const imported = getImport(node.callee);

                if (imported?.source === 'vue' && imported.name === 'onBeforeUnmount') {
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
