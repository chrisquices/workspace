// 044: Ban textarea interpolations.
// Adapted from no-textarea-mustache.js; implementation lives in this file.
// Source and exceptions: approved.md. Upstream MIT notices: ../../UPSTREAM-LICENSES.md.
// Fixed approved policy: [].
import require_index from "eslint-plugin-vue/dist/utils/index.js";
const utils = require_index.default;

export default {
    meta: {
        type: "problem",
        docs: { description: "Ban textarea interpolations." },
        schema: [],
        messages: {
            "unexpected": "Unexpected mustache. Use 'v-model' instead." + " Correct this violation while preserving comments, binding scope, and behavior."
        },
    },
    create(context) {

        return utils.defineTemplateBodyVisitor(context, { "VElement[rawName='textarea'] VExpressionContainer"(node) {
            if (node.parent.type !== "VElement") return;
            context.report({
                node,
                loc: node.loc,
                messageId: "unexpected"
            });
        } });
    },
};
