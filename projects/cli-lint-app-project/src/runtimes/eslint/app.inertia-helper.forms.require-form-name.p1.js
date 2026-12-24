// @description Require a supported suffix for Inertia Helper form names.
import { formSuffix, formSuffixes, factoryName, consumingDeclarator } from "#eslint/inertia-helper.js";

const description = "Require a supported suffix for Inertia Helper form names.";

export default {
    meta: {
        type: "problem",
        description: description,
        docs: {
            description: description,
        },
        schema: [],
        messages: {
            name: "End the form variable name with one of " + formSuffixes.join(", ") + ".",
        },
    },

    create(context) {
        return {
            CallExpression(node) {
                if (factoryName(context.sourceCode, node.callee) !== "useInertiaHelperForm") {
                    return;
                }

                const declarator = consumingDeclarator(node);

                if (declarator?.id.type === "Identifier" && !formSuffix(declarator.id.name)) {
                    context.report({
                        node: declarator.id,
                        messageId: "name",
                    });
                }
            },
        };
    },
};
