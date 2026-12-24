// @description Declare exactly one init function directly inside each headless factory.
import { isHeadlessFactory } from "#eslint/is-headless-factory.js";

export default {
    meta: {
        type: "suggestion",
        description: "Declare exactly one init function directly inside each headless factory.",
        schema: [],
        messages: {
            required: "Declare exactly one init() function directly inside this factory to contain its startup sequence. Found {{count}}.",
        },
    },

    create(context) {
        function validateFactory(node) {
            if (!isHeadlessFactory(node, context)) return;

            const declarations = node.body.body.filter(function (statement) {
                return (statement.type === "FunctionDeclaration"
                    && statement.id?.name === "init" && statement.body?.type === "BlockStatement");
            });

            if (declarations.length !== 1) {
                context.report({
                    node: node.id ?? node,
                    messageId: "required",
                    data: {
                        count: declarations.length,
                    },
                });
            }
        }

        return {
            FunctionDeclaration: validateFactory,
            FunctionExpression: validateFactory,
            ArrowFunctionExpression: validateFactory,
        };
    },
};
