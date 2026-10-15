import {isEngineFactory} from '../../helpers/ui-interactions/engine.js';

export default {
    meta: {
        type: 'suggestion',
        docs: {description: 'Require engines to end with init(); immediately followed by an object return.'},
        schema: [],
        messages: {
            ending: 'End the engine with init(); immediately followed by return {…};. Move other statements before this final pair while preserving initialization behavior.',
        },
    },

    create(context) {
        function validateEngine(node) {
            if (!isEngineFactory(node)) return;

            const statements = node.body.body;
            const last = statements.at(-1);
            const penultimate = statements.at(-2);
            const hasFinalPair = last?.type === 'ReturnStatement'
                && last.argument?.type === 'ObjectExpression'
                && penultimate?.type === 'ExpressionStatement'
                && penultimate.expression.type === 'CallExpression'
                && !penultimate.expression.optional
                && penultimate.expression.callee.type === 'Identifier'
                && penultimate.expression.callee.name === 'init'
                && penultimate.expression.arguments.length === 0;

            if (!hasFinalPair) context.report({node: last ?? node, messageId: 'ending'});
        }

        return {
            FunctionDeclaration: validateEngine,
            FunctionExpression: validateEngine,
            ArrowFunctionExpression: validateEngine,
        };
    },
};
