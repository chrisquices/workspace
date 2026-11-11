// 083: vue templates require valid v show.
// Adapted from valid-v-show.js; implementation lives in this file.
// Source and exceptions: approved.md. Upstream MIT notices: ../../UPSTREAM-LICENSES.md.
// Fixed approved policy: [].
import require_index from "eslint-plugin-vue/dist/utils/index.js";
const utils = require_index.default;

export default {
    meta: {
        type: "problem",
        docs: { description: "vue templates require valid v show." },
        schema: [],
        messages: {
            "unexpectedArgument": "'v-show' directives require no argument." + " Correct this violation while preserving comments, binding scope, and behavior.",
            "unexpectedModifier": "'v-show' directives require no modifier." + " Correct this violation while preserving comments, binding scope, and behavior.",
            "expectedValue": "'v-show' directives require that attribute value." + " Correct this violation while preserving comments, binding scope, and behavior.",
            "unexpectedTemplate": "'v-show' directives cannot be put on <template> tags." + " Correct this violation while preserving comments, binding scope, and behavior."
        },
    },
    create(context) {

        return utils.defineTemplateBodyVisitor(context, { "VAttribute[directive=true][key.name.name='show']"(node) {
            if (node.key.argument) context.report({
                node: node.key.argument,
                messageId: "unexpectedArgument"
            });
            const lastModifier = node.key.modifiers.at(-1);
            if (lastModifier) context.report({
                node,
                loc: {
                    start: node.key.modifiers[0].loc.start,
                    end: lastModifier.loc.end
                },
                messageId: "unexpectedModifier"
            });
            if (!node.value || utils.isEmptyValueDirective(node, context)) context.report({
                node,
                messageId: "expectedValue"
            });
            if (node.parent.parent.name === "template") context.report({
                node,
                messageId: "unexpectedTemplate"
            });
        } });
    },
};
