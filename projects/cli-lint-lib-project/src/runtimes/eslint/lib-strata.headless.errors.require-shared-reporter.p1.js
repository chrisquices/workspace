// @description Use the shared error reporter with the callback under config.events.onError.
import { isHeadlessFactory } from "#eslint/is-headless-factory.js";
import { trackHeadlessConfigReferences } from "#eslint/track-headless-config-references.js";
import { isSharedErrorReporterFactory } from "#eslint/is-shared-error-reporter-factory.js";
import { unwrapExpression } from "#eslint/unwrap-expression.js";

export default {
    meta: {
        type: "suggestion",
        description: "Use the shared error reporter with the callback under config.events.onError.",
        schema: [],
        messages: {
            flat: "Declare the error callback under config.events.onError, not config.onError.",
            reporter: "Create the error reporter using createErrorReporter from lib-strata/headless/core. Pass config.events.onError directly or through a destructured alias.",
        },
    },

    create(context) {
        const source = context.sourceCode;

        function validateFactory(factory) {
            if (!isHeadlessFactory(factory, context)) {
                return;
            }

            const config = source
                .getScope(factory).set
                .get("config");

            if (!config) return;

            const declarations = factory.body.body
                .filter(function (statement) { return (statement.type === "VariableDeclaration"); })
                .flatMap(function (statement) { return (statement.declarations); });
            const { getPath, nodes, paths } = trackHeadlessConfigReferences(context, factory);
            const configPaths = [...paths.values(), ...nodes.map(getPath)];
            let hasFlatOnError = configPaths.some(function (path) { return (path?.join(".") === "onError"); });
            let hasOnError = configPaths.some(function (path) { return (path?.join(".") === "events.onError"); });
            const services = source.parserServices;

            if (services.program && services.esTreeNodeToTSNodeMap) {
                const declaration = declarations.find(function (entry) { return (entry.id.type === "ObjectPattern" && getPath(entry.init)?.length === 0); });

                if (declaration) {
                    const checker = services.program.getTypeChecker();
                    const type = checker.getTypeAtLocation(services.esTreeNodeToTSNodeMap.get(declaration.init));
                    const events = checker.getPropertyOfType(type, "events");
                    const eventType = events && checker.getNonNullableType(checker.getTypeOfSymbolAtLocation(events, services.esTreeNodeToTSNodeMap.get(declaration.init)));

                    hasFlatOnError ||= Boolean(checker.getPropertyOfType(type, "onError"));
                    hasOnError ||= Boolean(eventType && checker.getPropertyOfType(eventType, "onError"));
                }
            }

            if (hasFlatOnError) {
                context.report({
                    node: factory,
                    messageId: "flat",
                });

                return;
            }

            if (!hasOnError) return;

            const found = declarations.some(function (declaration) {
                const call = unwrapExpression(declaration.init);

                if (declaration.id.type !== "Identifier" || call?.type !== "CallExpression" || call.optional
                    || call.arguments.length !== 1 || !isSharedErrorReporterFactory(call.callee, context)) {
                    return false;
                }

                return getPath(call.arguments[0])?.join(".") === "events.onError";
            });

            if (!found) {
                context.report({
                    node: factory,
                    messageId: "reporter",
                });
            }
        }

        return {
            'FunctionDeclaration:exit': validateFactory,
            'FunctionExpression:exit': validateFactory,
            'ArrowFunctionExpression:exit': validateFactory,
        };
    },
};
