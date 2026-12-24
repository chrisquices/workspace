// @description Require openable to match the Inertia Helper form suffix.
import { createInertiaCallAnalyzer } from "#eslint/create-inertia-call-analyzer.js";
import { resolveImportOrigin } from "#eslint/resolve-import-origin.js";
import { formSuffix, openableBySuffix, isInertiaHelperFormImport } from "#eslint/inertia-helper.js";
import { unwrapExpression } from "#eslint/unwrap-expression.js";

export default {
    meta: {
        type: "problem",
        description: "Require openable to match the Inertia Helper form suffix.",
        schema: [],
        messages: {
            openable: "Set config.openable to {{expected}} for {{name}} because its suffix is {{suffix}}.",
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const bindings = createInertiaCallAnalyzer(sourceCode);

        return {
            VariableDeclarator(node) {
                const call = unwrapExpression(node.init);

                if (node.id.type !== "Identifier" || call?.type !== "CallExpression") {
                    return;
                }

                const factory = resolveImportOrigin(call.callee, sourceCode);

                if (!isInertiaHelperFormImport(factory)) {
                    return;
                }

                const suffix = formSuffix(node.id.name);

                if (!suffix) return;

                const expected = openableBySuffix[suffix];
                const configs = call.arguments.length === 1 && call.arguments[0].type !== "SpreadElement"
                    ? bindings.objectProperty(call.arguments[0], "config")
                    : [];
                const matches = configs.length > 0 && configs.every(function (config) {
                    if (!config.expression) return false;

                    return bindings
                        .objectProperty(config.expression, "openable", config.seen)
                        .every(function (value) {
                            const expression = unwrapExpression(value.expression);

                            return expression?.type === "Literal" && expression.value === expected;
                        });
                });

                if (!matches) {
                    context.report({
                        node: node.id,
                        messageId: "openable",
                        data: {
                            name: node.id.name,
                            suffix: suffix,
                            expected: String(expected),
                        },
                    });
                }
            },
        };
    },
};
