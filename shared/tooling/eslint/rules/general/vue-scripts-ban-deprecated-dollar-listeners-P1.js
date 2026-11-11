// 011: Ban deprecated $listeners.
// Adapted from no-deprecated-dollar-listeners-api.js; implementation lives in this file.
// Source and exceptions: approved.md. Upstream MIT notices: ../../UPSTREAM-LICENSES.md.
// Fixed approved policy: [].
import require_index from "eslint-plugin-vue/dist/utils/index.js";
const utils = require_index.default;

export default {
    meta: {
        type: "problem",
        docs: { description: "Ban deprecated $listeners." },
        schema: [],
        messages: {
            "deprecated": "The `$listeners` is deprecated." + " Correct this violation while preserving comments, binding scope, and behavior."
        },
    },
    create(context) {

        return utils.defineTemplateBodyVisitor(context, { VExpressionContainer(node) {
            for (const reference of node.references) {
                if (reference.variable != null) continue;
                if (reference.id.name === "$listeners") context.report({
                    node: reference.id,
                    messageId: "deprecated"
                });
            }
        } }, utils.defineVueVisitor(context, { MemberExpression(node) {
            if (node.property.type !== "Identifier" || node.property.name !== "$listeners" || !utils.isThis(node.object, context)) return;
            context.report({
                node: node.property,
                messageId: "deprecated"
            });
        } }));
    },
};
