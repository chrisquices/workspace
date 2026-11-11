// 025: vue templates ban deprecated v is.
// Adapted from no-deprecated-v-is.js; implementation lives in this file.
// Source and exceptions: approved.md. Upstream MIT notices: ../../UPSTREAM-LICENSES.md.
// Fixed approved policy: [].
import require_index from "eslint-plugin-vue/dist/utils/index.js";
const utils = require_index.default;

export default {
    meta: {
        type: "suggestion",
        docs: { description: "Ban the deprecated v-is directive." },
        schema: [],
        messages: {
            forbiddenVIs: "Replace deprecated v-is with an explicit component or <component :is=\"...\"> in this Vue file. Preserve bindings and native DOM parsing constraints; choose the replacement manually."
        },
    },
    create(context) {

        return utils.defineTemplateBodyVisitor(context, {
            "VAttribute[directive=true][key.name.name='is']"(node) {
                context.report({ node: node.key, messageId: "forbiddenVIs" });
            },
        });
    },
};
