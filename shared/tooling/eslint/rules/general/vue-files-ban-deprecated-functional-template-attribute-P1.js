// 015: vue files ban deprecated functional template attribute.
// Adapted from no-deprecated-functional-template.js; implementation lives in this file.
// Source and exceptions: approved.md. Upstream MIT notices: ../../UPSTREAM-LICENSES.md.
// Fixed approved policy: [].
import require_index from "eslint-plugin-vue/dist/utils/index.js";
const utils = require_index.default;

export default {
    meta: {
        type: "problem",
        docs: { description: "vue files ban deprecated functional template attribute." },
        schema: [],
        messages: {
            "unexpected": "The `functional` template are deprecated." + " Correct this violation while preserving comments, binding scope, and behavior."
        },
    },
    create(context) {

        return { Program(program) {
            const element = program.templateBody;
            if (element == null) return;
            const functional = utils.getAttribute(element, "functional");
            if (functional) context.report({
                node: functional,
                messageId: "unexpected"
            });
        } };
    },
};
