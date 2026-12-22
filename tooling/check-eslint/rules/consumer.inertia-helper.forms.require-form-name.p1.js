import { isSurfaceName, factoryName, consumingDeclarator } from "#eslint/helpers/inertia-helper.js";

const description = "require Form, Dialog, Sheet, or Drawer suffixes for Inertia Helper forms";

export default {
    meta: {
        type: "problem",
        description: description,
        docs: {
            description: description,
        },
        schema: [],
        messages: {
            name: "useInertiaHelperForm variable names must end in Form, Dialog, Sheet, or Drawer.",
        },
    },

    create(context) {
        return {
            CallExpression(node) {
                if (factoryName(context.sourceCode, node.callee) !== "useInertiaHelperForm") {
                    return;
                }

                const declarator = consumingDeclarator(node);

                if (declarator?.id.type === "Identifier" && !declarator.id.name.endsWith("Form")
                    && !isSurfaceName(declarator.id.name)) {
                    context.report({
                        node: declarator.id,
                        messageId: "name",
                    });
                }
            },
        };
    },
};
