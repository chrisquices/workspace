// 054: Require component is targets.
// Adapted from require-component-is.js; implementation lives in this file.
// Source and exceptions: approved.md. Upstream MIT notices: ../../UPSTREAM-LICENSES.md.
// Fixed approved policy: [].
import require_index from "eslint-plugin-vue/dist/utils/index.js";
const utils = require_index.default;

export default {
    meta: {
        type: "problem",
        docs: { description: "Require component is targets." },
        schema: [],
        messages: {
            "requireComponentIs": "Expected '<component>' elements to have 'v-bind:is' attribute." + " Correct this violation while preserving comments, binding scope, and behavior."
        },
    },
    create(context) {

        return utils.defineTemplateBodyVisitor(context, { "VElement[name='component']"(node) {
            if (!utils.hasDirective(node, "bind", "is")) context.report({
                node,
                loc: node.loc,
                messageId: "requireComponentIs"
            });
        } });
    },
};
