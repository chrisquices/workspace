// 025: vue templates ban deprecated v is.
// Adapted from no-deprecated-v-is.js; implementation lives in this file.
// Source and exceptions: approved.md. Upstream MIT notices: ../../UPSTREAM-LICENSES.md.
// Fixed approved policy: [].
import require_index from "eslint-plugin-vue/dist/utils/index.js";
import require_v_is from "./syntaxes/v-is.js";
const utils = require_index.default;

export default {
    meta: {
        type: "suggestion",
        docs: { description: "vue templates ban deprecated v is." },
        schema: [],
        messages: {
            "forbiddenVIs": "`v-is` directive is deprecated." + " Correct this violation while preserving comments, binding scope, and behavior."
        },
    },
    create(context) {

        const templateBodyVisitor = require_v_is.default.createTemplateBodyVisitor(context);
        return utils.defineTemplateBodyVisitor(context, templateBodyVisitor);
    },
};
