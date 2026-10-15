import {isEngineFactory} from '../../helpers/ui-interactions/engine.js';

export default {
    meta: {
        type: 'suggestion',
        docs: {description: 'Require the engine public handle to contain only shorthand identifier references.'},
        schema: [],
        messages: {
            handle: 'Return the public handle as an object literal containing only shorthand references, such as return {play, pause, destroy};.',
            property: 'Expose an existing function using a shorthand property in the public handle. Do not use explicit key/value pairs, wrappers, nested objects, getters, or spreads.',
        },
    },

    create(context) {
        function validateEngine(node) {
            if (!isEngineFactory(node)) return;

            const finalReturn = node.body.body.at(-1);
            if (finalReturn?.type !== 'ReturnStatement' || finalReturn.argument?.type !== 'ObjectExpression') {
                context.report({node: finalReturn ?? node, messageId: 'handle'});
                return;
            }

            for (const property of finalReturn.argument.properties) {
                if (property.type !== 'Property' || !property.shorthand || property.computed
                    || property.method || property.kind !== 'init' || property.value.type !== 'Identifier') {
                    context.report({node: property, messageId: 'property'});
                }
            }
        }

        return {
            FunctionDeclaration: validateEngine,
            FunctionExpression: validateEngine,
            ArrowFunctionExpression: validateEngine,
        };
    },
};
