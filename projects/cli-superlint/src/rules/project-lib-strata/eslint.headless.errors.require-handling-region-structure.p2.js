// @description Place Error Handling after Reactive Configuration and create its shared error reporter.
import { trackHeadlessConfigReferences } from "#eslint/track-headless-config-references.js";
import createHeadlessRegionRule from "#eslint/create-headless-region-rule.js";
import { isSharedErrorReporterFactory } from "#eslint/is-shared-error-reporter-factory.js";
import { unwrapExpression } from "#eslint/unwrap-expression.js";

const rule = createHeadlessRegionRule({
    description: "Place Error Handling after Reactive Configuration and create its shared error reporter.",
    name: "Error Handling",
    after: "Reactive Configuration",
    index: 5,

    validateContents(context, contents, region, factory) {
        const { getPath } = trackHeadlessConfigReferences(context, factory);
        const reporters = contents
            .filter(function (statement) {
                return (statement.type === "VariableDeclaration"
                    && ["const", "let"].includes(statement.kind));
            })
            .flatMap(function (statement) { return (statement.declarations); })
            .filter(function (declaration) { return (declaration.id.type === "Identifier" && declaration.id.name === "reportError"); });
        const call = unwrapExpression(reporters[0]?.init);
        const argument = call?.type === "CallExpression" ? unwrapExpression(call.arguments[0]) : null;

        if (reporters.length !== 1 || call?.type !== "CallExpression" || call.optional
            || call.arguments.length !== 1 || !isSharedErrorReporterFactory(call.callee, context)
            || getPath(argument)?.join(".") !== "events.onError") {
            context.report({
                node: reporters[0] ?? region.opening,
                messageId: "reporter",
            });
        }
    },
});

rule.meta.messages.reporter = "Declare reportError inside Error Handling using the shared createErrorReporter factory and the callback from config.events.onError, directly or through a destructured alias. Move a flat config.onError callback into config.events. Use const, or let when the callback can change.";

export default rule;
