import ts from 'typescript';
import {isEngineFactory} from '../shared/engine.js';

function unwrap(node) {
    while (node && ['TSAsExpression', 'TSTypeAssertion', 'TSNonNullExpression', 'TSSatisfiesExpression', 'ChainExpression'].includes(node.type)) node = node.expression;
    return node;
}

export default {
    meta: {
        type: 'suggestion',
        docs: {description: 'Reject direct invocation of typed config notification callbacks and their local aliases.'},
        schema: [],
        messages: {
            isolated: 'Invoke this consumer callback through callConsumer() or an existing isolation helper, rather than calling it directly.',
        },
    },

    create(context) {
        const source = context.sourceCode;
        const services = source.parserServices;
        if (!services.program || !services.esTreeNodeToTSNodeMap) throw new Error('require-isolated-consumer-callbacks requires TypeScript parserOptions.project.');
        const checker = services.program.getTypeChecker();

        function binding(identifier) {
            let scope = source.getScope(identifier);
            while (scope) {
                const variable = scope.set.get(identifier.name);
                if (variable) return variable;
                scope = scope.upper;
            }
            return null;
        }

        function callable(node) {
            const tsNode = services.esTreeNodeToTSNodeMap.get(node);
            if (!tsNode) return false;

            const type = checker.getNonNullableType(checker.getTypeAtLocation(tsNode));

            return type.getCallSignatures().some(function (signature) {
                const result = checker.getReturnTypeOfSignature(signature);

                return Boolean(result.flags & (
                    ts.TypeFlags.Void |
                    ts.TypeFlags.Undefined |
                    ts.TypeFlags.Never
                ));
            });
        }

        function validateEngine(engine) {
            if (!isEngineFactory(engine)) return;
            const config = source.getScope(engine).set.get('config');
            if (!config) return;
            const callbacks = new Set();
            const nodes = [];
            function collect(node) {
                nodes.push(node);
                for (const key of source.visitorKeys[node.type] ?? []) {
                    const children = node[key];
                    if (Array.isArray(children)) {
                        for (const child of children) if (child?.type) collect(child);
                    } else if (children?.type) collect(children);
                }
            }
            collect(engine.body);

            for (const node of nodes) {
                if (node.type !== 'VariableDeclarator' || node.id.type !== 'ObjectPattern') continue;
                const init = unwrap(node.init);
                if (init?.type !== 'Identifier' || binding(init) !== config) continue;
                for (const variable of source.getDeclaredVariables(node)) {
                    if (variable.identifiers.some(callable)) callbacks.add(variable);
                }
            }

            function isCallback(expression) {
                expression = unwrap(expression);
                if (expression?.type === 'Identifier') return callbacks.has(binding(expression));
                if (expression?.type === 'MemberExpression') {
                    const object = unwrap(expression.object);
                    return object.type === 'Identifier' && binding(object) === config && callable(expression);
                }
                return false;
            }

            // Follow simple aliases without treating unrelated same-name bindings as callbacks.
            let changed;
            do {
                changed = false;
                for (const node of nodes) {
                    const target = node.type === 'VariableDeclarator' ? node.id
                        : node.type === 'AssignmentExpression' && node.operator === '=' ? node.left : null;
                    const value = node.type === 'VariableDeclarator' ? node.init : node.right;
                    if (target?.type !== 'Identifier' || !isCallback(value)) continue;
                    const variable = binding(target);
                    if (variable && !callbacks.has(variable)) {
                        callbacks.add(variable);
                        changed = true;
                    }
                }
            } while (changed);

            for (const node of nodes) {
                if (node.type !== 'CallExpression') continue;
                const callee = unwrap(node.callee);
                const method = callee.type === 'MemberExpression'
                    ? callee.computed ? callee.property.value : callee.property.name : null;
                if (isCallback(callee) || (['call', 'apply'].includes(method) && isCallback(callee.object))) {
                    context.report({node, messageId: 'isolated'});
                }
            }
        }

        return {
            'FunctionDeclaration:exit': validateEngine,
            'FunctionExpression:exit': validateEngine,
            'ArrowFunctionExpression:exit': validateEngine,
        };
    },
};
