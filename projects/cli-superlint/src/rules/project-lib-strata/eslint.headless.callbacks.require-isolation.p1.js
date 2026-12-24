// @description Invoke consumer notification callbacks through an isolation helper.
import ts from "typescript";
import { getLiteralMemberName } from "#eslint/get-static-property-name.js";
import { trackHeadlessConfigReferences } from "#eslint/track-headless-config-references.js";
import { isHeadlessFactory } from "#eslint/is-headless-factory.js";

function unwrap(node) {
    while (node && ["TSAsExpression", "TSTypeAssertion", "TSNonNullExpression", "TSSatisfiesExpression", "ChainExpression"].includes(node.type)) node = node.expression;
    return node;
}

export default {
    meta: {
        type: "suggestion",
        description: "Invoke consumer notification callbacks through an isolation helper.",
        schema: [],
        messages: {
            isolated: "Invoke this consumer callback through callConsumer() or an existing isolation helper, rather than calling it directly.",
        },
    },

    create(context) {
        const source = context.sourceCode;
        const services = source.parserServices;

        if (!services.program || !services.esTreeNodeToTSNodeMap) {
            throw new Error(`${context.id} requires TypeScript parserOptions.project.`);
        }

        const checker = services.program.getTypeChecker();

        function callable(node) {
            const tsNode = services.esTreeNodeToTSNodeMap.get(node);

            if (!tsNode) return false;

            const type = checker.getNonNullableType(checker.getTypeAtLocation(tsNode));

            return type
                .getCallSignatures()
                .some(function (signature) {
                    const result = checker.getReturnTypeOfSignature(signature);

                    return Boolean(result.flags & (
                        ts.TypeFlags.Void
                        | ts.TypeFlags.Undefined
                        | ts.TypeFlags.Never
                    ));
                });
        }

        function validateFactory(factory) {
            if (!isHeadlessFactory(factory, context)) {
                return;
            }

            const config = source
                .getScope(factory).set
                .get("config");

            if (!config) return;

            const { getPath, nodes } = trackHeadlessConfigReferences(context, factory);

            function isCallback(expression) {
                expression = unwrap(expression);
                const path = getPath(expression);

                return path?.length > 0 && callable(expression);
            }

            for (const node of nodes) {
                if (node.type !== "CallExpression") {
                    continue;
                }

                const callee = unwrap(node.callee);
                const method = getLiteralMemberName(callee);

                if (isCallback(callee) || (["call", "apply"].includes(method) && isCallback(callee.object))) {
                    context.report({
                        node: node,
                        messageId: "isolated",
                    });
                }
            }
        }

        return {
            'FunctionDeclaration:exit': validateFactory,
            'FunctionExpression:exit': validateFactory,
            'ArrowFunctionExpression:exit': validateFactory,
        };
    },
};
