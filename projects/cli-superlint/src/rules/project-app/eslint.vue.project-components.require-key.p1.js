// @description Require key or :key on project-local Vue components.
import vueUtils from "eslint-plugin-vue/dist/utils/index.js";
import { isProjectVueComponent } from "#eslint/get-imported-vue-component-roots.js";

const utils = vueUtils.default;

export default {
    meta: {
        type: "suggestion",
        description: "Require key or :key on project-local Vue components.",
        schema: [],
        messages: {
            missingKey: "Add a key to <{{element}}> that identifies this instance among its siblings.",
        },
    },

    create(context) {
        return context.sourceCode.parserServices.defineTemplateBodyVisitor({
            VElement(node) {
                if (utils.hasAttribute(node, "key") || utils.hasDirective(node, "bind", "key")) {
                    return;
                }

                const parent = node.parent;

                if (parent.rawName === "template" && utils.hasDirective(parent, "for") && !utils.hasDirective(node, "for")) {
                    return;
                }

                if (!isProjectVueComponent(context, node)) {
                    return;
                }

                context.report({
                    node: node.startTag,
                    messageId: "missingKey",
                    data: {
                        element: node.rawName,
                    },
                });
            },
        });
    },
};
