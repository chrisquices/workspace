// 024: vue templates ban deprecated sync binding modifiers.
// Adapted from no-deprecated-v-bind-sync.js; implementation lives in this file.
// Source and exceptions: approved.md. Upstream MIT notices: ../../UPSTREAM-LICENSES.md.
// Fixed approved policy: [].
import require_index from "eslint-plugin-vue/dist/utils/index.js";
const utils = require_index.default;

export default {
    meta: {
        type: "problem",
        docs: { description: "vue templates ban deprecated sync binding modifiers." },
        schema: [],
        messages: {
            "syncModifierIsDeprecated": "'.sync' modifier on 'v-bind' directive is deprecated. Use 'v-model:propName' instead." + " Correct this violation while preserving comments, binding scope, and behavior."
        },
    },
    create(context) {

        return utils.defineTemplateBodyVisitor(context, { "VAttribute[directive=true][key.name.name='bind']"(node) {
            if (node.key.modifiers.map((mod) => mod.name).includes("sync")) context.report({
                node,
                loc: node.loc,
                messageId: "syncModifierIsDeprecated"
            });
        } });
    },
};
