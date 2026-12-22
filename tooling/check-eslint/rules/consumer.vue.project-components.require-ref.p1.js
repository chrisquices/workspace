import vueUtils from "eslint-plugin-vue/dist/utils/index.js";
import { isProjectVueComponent } from "#eslint/helpers/get-imported-vue-component-roots.js";

const utils = vueUtils.default;

export default {
    meta: {
        type: "suggestion",
        description: "Require ref or :ref on project-local Vue components.",
        includeInReadme: true,
        schema: [],
        messages: {
            missingRef: "Add a ref to <{{element}}>.",
        },
    },

    create(context) {
        return context.sourceCode.parserServices.defineTemplateBodyVisitor({
            VElement(node) {
                if (utils.hasAttribute(node, "ref") || utils.hasDirective(node, "bind", "ref")) {
                    return;
                }

                if (!isProjectVueComponent(context, node)) {
                    return;
                }

                context.report({
                    node: node.startTag,
                    messageId: "missingRef",
                    data: {
                        element: node.rawName,
                    },
                });
            },
        });
    },
};
