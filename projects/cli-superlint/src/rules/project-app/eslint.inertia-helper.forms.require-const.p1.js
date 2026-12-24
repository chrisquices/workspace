// @description require a named const for Inertia Helper composables
import { factoryName, consumingDeclarator } from "#eslint/inertia-helper.js";

const description = "require a named const for Inertia Helper composables";

export default {
    meta: {
        type: "problem",
        description: description,
        docs: {
            description: description,
        },
        schema: [],
        messages: {
            declaration: "{{ factory }} must be assigned directly to a named const.",
        },
    },

    create(context) {
        return {
            CallExpression(node) {
                const factory = factoryName(context.sourceCode, node.callee);

                if (!factory) return;

                const declarator = consumingDeclarator(node);

                if (declarator?.id.type !== "Identifier" || declarator.parent.kind !== "const") {
                    context.report({
                        node: node,
                        messageId: "declaration",
                        data: {
                            factory: factory,
                        },
                    });
                }
            },
        };
    },
};
