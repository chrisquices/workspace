// 101: Ban multiple component definitions.
// Adapted from one-component-per-file.js; implementation lives in this file.
// Source and exceptions: approved.md. Upstream MIT notices: ../../UPSTREAM-LICENSES.md.
// Fixed approved policy: [].
import require_index from "eslint-plugin-vue/dist/utils/index.js";
const utils = require_index.default;

export default {
    meta: {
        type: "suggestion",
        docs: { description: "Ban multiple component definitions." },
        schema: [],
        messages: {
            "tooManyComponents": "There is more than one component in this file." + " Correct this violation while preserving comments, binding scope, and behavior."
        },
    },
    create(context) {

        const components = [];
        return Object.assign({}, utils.executeOnVueComponent(context, (node, type) => {
            if (type === "definition") {
                if (utils.getVueComponentDefinitionType(context, node) === "mixin") return;
            }
            components.push(node);
        }), { "Program:exit"() {
            if (components.length > 1) for (const node of components) context.report({
                node,
                messageId: "tooManyComponents"
            });
        } });
    },
};
