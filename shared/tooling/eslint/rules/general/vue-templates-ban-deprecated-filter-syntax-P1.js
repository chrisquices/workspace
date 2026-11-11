// 014: vue templates ban deprecated filter syntax.
// Adapted from no-deprecated-filter.js; implementation lives in this file.
// Source and exceptions: approved.md. Upstream MIT notices: ../../UPSTREAM-LICENSES.md.
// Fixed approved policy: [].
import require_index from "eslint-plugin-vue/dist/utils/index.js";
const utils = require_index.default;

export default {
    meta: {
        type: "problem",
        docs: { description: "vue templates ban deprecated filter syntax." },
        schema: [],
        messages: {
            "noDeprecatedFilter": "Filters are deprecated." + " Correct this violation while preserving comments, binding scope, and behavior."
        },
    },
    create(context) {

        return utils.defineTemplateBodyVisitor(context, { VFilterSequenceExpression(node) {
            context.report({
                node,
                loc: node.loc,
                messageId: "noDeprecatedFilter"
            });
        } });
    },
};
