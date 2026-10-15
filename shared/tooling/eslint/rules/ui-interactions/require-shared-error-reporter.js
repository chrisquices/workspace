import {isEngineFactory} from '../../helpers/ui-interactions/engine.js';
import {createErrorReporterHelpers, unwrap, propertyName} from '../../helpers/ui-interactions/error-reporter.js';

export default {
    meta: {
        type: 'suggestion',
        docs: {description: 'Require engines exposing onError to create a reporter with the shared createErrorReporter factory.'},
        schema: [],
        messages: {
            reporter: 'Create the error reporter using the shared createErrorReporter(onError). Import it from workspace-packages/ui-interactions/shared/core and pass this engine\'s onError callback.',
        },
    },

    create(context) {
        const source = context.sourceCode;
        const {binding, isSharedFactory} = createErrorReporterHelpers(context);

        function validateEngine(engine) {
            if (!isEngineFactory(engine)) return;
            const config = source.getScope(engine).set.get('config');
            if (!config) return;
            const declarations = engine.body.body.filter(statement => statement.type === 'VariableDeclaration')
                .flatMap(statement => statement.declarations);
            const callbacks = new Set();
            let hasOnError = false;
            for (const declaration of declarations) {
                const init = unwrap(declaration.init);
                if (declaration.id.type !== 'ObjectPattern' || init?.type !== 'Identifier' || binding(init) !== config) continue;
                const services = source.parserServices;
                if (services.program && services.esTreeNodeToTSNodeMap) {
                    const checker = services.program.getTypeChecker();
                    hasOnError ||= Boolean(checker.getPropertyOfType(checker.getTypeAtLocation(services.esTreeNodeToTSNodeMap.get(init)), 'onError'));
                }
                for (const property of declaration.id.properties) {
                    if (property.type !== 'Property') continue;
                    const name = property.computed ? property.key.value : property.key.name ?? property.key.value;
                    if (name !== 'onError') continue;
                    hasOnError = true;
                    const value = property.value.type === 'AssignmentPattern' ? property.value.left : property.value;
                    if (value.type === 'Identifier') callbacks.add(binding(value));
                }
            }
            if (!hasOnError) return;
            const found = declarations.some(declaration => {
                const call = unwrap(declaration.init);
                if (declaration.id.type !== 'Identifier' || call?.type !== 'CallExpression' || call.optional
                    || call.arguments.length !== 1 || !isSharedFactory(call.callee)) return false;
                const argument = unwrap(call.arguments[0]);
                if (argument.type === 'Identifier') return callbacks.has(binding(argument));
                return argument.type === 'MemberExpression' && propertyName(argument) === 'onError'
                    && unwrap(argument.object).type === 'Identifier' && binding(unwrap(argument.object)) === config;
            });
            if (!found) context.report({node: engine, messageId: 'reporter'});
        }

        return {
            'FunctionDeclaration:exit': validateEngine,
            'FunctionExpression:exit': validateEngine,
            'ArrowFunctionExpression:exit': validateEngine,
        };
    },
};
