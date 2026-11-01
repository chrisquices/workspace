import {isEngineFactory} from '../shared/engine.js';
import {createConfigReferences} from '../shared/config-references.js';
import {createErrorReporterHelpers, unwrap} from '../shared/error-reporter.js';

export default {
    meta: {
        type: 'suggestion',
        docs: {description: 'Require engines exposing onError to create a reporter with the shared createErrorReporter factory.'},
        schema: [],
        messages: {
            reporter: 'Create the error reporter using the shared createErrorReporter(onError). Import it from workspace-packages/ui-engines/shared/core and pass this engine\'s onError callback.',
        },
    },

    create(context) {
        const source = context.sourceCode;
        const {isSharedFactory} = createErrorReporterHelpers(context);

        function validateEngine(engine) {
            if (!isEngineFactory(engine)) return;
            const config = source.getScope(engine).set.get('config');
            if (!config) return;
            const declarations = engine.body.body.filter(statement => statement.type === 'VariableDeclaration')
                .flatMap(statement => statement.declarations);
            const {getPath, nodes, paths} = createConfigReferences(context, engine);
            let hasOnError = [...paths.values(), ...nodes.map(getPath)].some(path => ['onError', 'events.onError'].includes(path?.join('.')));
            const services = source.parserServices;
            if (services.program && services.esTreeNodeToTSNodeMap) {
                const declaration = declarations.find(entry => entry.id.type === 'ObjectPattern' && getPath(entry.init)?.length === 0);
                if (declaration) {
                    const checker = services.program.getTypeChecker();
                    const type = checker.getTypeAtLocation(services.esTreeNodeToTSNodeMap.get(declaration.init));
                    const events = checker.getPropertyOfType(type, 'events');
                    const eventType = events && checker.getNonNullableType(checker.getTypeOfSymbolAtLocation(events, services.esTreeNodeToTSNodeMap.get(declaration.init)));
                    hasOnError ||= Boolean(checker.getPropertyOfType(type, 'onError') || eventType && checker.getPropertyOfType(eventType, 'onError'));
                }
            }
            if (!hasOnError) return;
            const found = declarations.some(declaration => {
                const call = unwrap(declaration.init);
                if (declaration.id.type !== 'Identifier' || call?.type !== 'CallExpression' || call.optional
                    || call.arguments.length !== 1 || !isSharedFactory(call.callee)) return false;
                return ['onError', 'events.onError'].includes(getPath(call.arguments[0])?.join('.'));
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
