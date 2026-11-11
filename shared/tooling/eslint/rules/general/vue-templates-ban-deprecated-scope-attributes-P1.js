// 021: vue templates ban deprecated scope attributes.
// Adapted from no-deprecated-scope-attribute.js; implementation lives in this file.
// Source and exceptions: approved.md. Upstream MIT notices: ../../UPSTREAM-LICENSES.md.
// Fixed approved policy: [].
import require_index from "eslint-plugin-vue/dist/utils/index.js";
import require_scope_attribute from "./syntaxes/scope-attribute.js";
const utils = require_index.default;

export default {
    meta: {
        type: "suggestion",
        docs: { description: "vue templates ban deprecated scope attributes." },
        schema: [],
        messages: {
            "forbiddenScopeAttribute": "`scope` attributes are deprecated." + " Correct this violation while preserving comments, binding scope, and behavior."
        },
    },
    create(context) {

        const templateBodyVisitor = require_scope_attribute.default.createTemplateBodyVisitor(context);
        return utils.defineTemplateBodyVisitor(context, templateBodyVisitor);
    },
};
