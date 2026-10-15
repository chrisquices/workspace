import {isEngineFactory} from '../../helpers/ui-interactions/engine.js';

export default {
    meta: {
        type: 'suggestion',
        docs: {description: 'Require exactly one directly declared init function inside each UI interaction engine.'},
        schema: [],
        messages: {
            required: 'Declare exactly one init() function directly inside this engine to contain its startup sequence. Found {{count}}.',
        },
    },

    create(context) {
        function validateEngine(node) {
            if (!isEngineFactory(node)) return;

            const declarations = node.body.body.filter(statement => statement.type === 'FunctionDeclaration'
                && statement.id?.name === 'init' && statement.body?.type === 'BlockStatement');
            if (declarations.length !== 1) {
                context.report({node: node.id ?? node, messageId: 'required', data: {count: declarations.length}});
            }
        }

        return {
            FunctionDeclaration: validateEngine,
            FunctionExpression: validateEngine,
            ArrowFunctionExpression: validateEngine,
        };
    },
};
