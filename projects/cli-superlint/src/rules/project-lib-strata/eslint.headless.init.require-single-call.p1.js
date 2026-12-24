// @description Call init once before the final return without aliasing or passing it.
import { isHeadlessFactory } from "#eslint/is-headless-factory.js";

export default {
    meta: {
        type: "suggestion",
        description: "Call init once before the final return without aliasing or passing it.",
        schema: [],
        messages: {
            reference: "Call init() exactly once, directly at the factory's end. Do not invoke it elsewhere, reassign it, or pass it as a callback or alias.",
            missing: "Call init() once directly before the factory's final return statement.",
        },
    },

    create(context) {
        function validateFactory(node) {
            if (!isHeadlessFactory(node, context)) return;

            const statements = node.body.body;
            const declarations = statements.filter(function (statement) { return (statement.type === "FunctionDeclaration" && statement.id?.name === "init"); });

            if (declarations.length !== 1) return;

            const declaration = declarations[0];
            const variable = context.sourceCode
                .getDeclaredVariables(declaration)
                .find(function (binding) {
                    return (binding.name === "init"
                        && binding.defs.some(function (definition) { return (definition.node === declaration); }));
                });

            if (!variable) return;

            const last = statements.at(-1);
            const penultimate = statements.at(-2);
            const finalCall = last?.type === "ReturnStatement" && penultimate?.type === "ExpressionStatement"
                && penultimate.expression.type === "CallExpression" && !penultimate.expression.optional
                && penultimate.expression.arguments.length === 0
                ? penultimate.expression
                : null;
            let hasFinalCall = false;

            // Binding references include nested closures while excluding unrelated, shadowed init names.
            for (const reference of variable.references) {
                if (reference.isValueReference === false) {
                    continue;
                }

                const identifier = reference.identifier;

                if (finalCall?.callee === identifier && reference.isReadOnly()) {
                    hasFinalCall = true;
                } else {
                    context.report({
                        node: identifier,
                        messageId: "reference",
                    });
                }
            }

            if (!hasFinalCall) {
                context.report({
                    node: declaration.id,
                    messageId: "missing",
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
