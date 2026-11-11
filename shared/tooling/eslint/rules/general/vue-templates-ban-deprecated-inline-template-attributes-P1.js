// 017: vue templates ban deprecated inline template attributes.
// Adapted from no-deprecated-inline-template.js; implementation lives in this file.
// Source and exceptions: approved.md. Upstream MIT notices: ../../UPSTREAM-LICENSES.md.
// Fixed approved policy: [].
import require_index from "eslint-plugin-vue/dist/utils/index.js";
const utils = require_index.default;

export default {
    meta: {
        type: "problem",
        docs: { description: "vue templates ban deprecated inline template attributes." },
        schema: [],
        messages: {
            "unexpected": "`inline-template` are deprecated." + " Correct this violation while preserving comments, binding scope, and behavior."
        },
    },
    create(context) {

        return utils.defineTemplateBodyVisitor(context, { "VAttribute[directive=false] > VIdentifier[rawName='inline-template']"(node) {
            context.report({
                node,
                loc: node.loc,
                messageId: "unexpected"
            });
        } });
    },
};
