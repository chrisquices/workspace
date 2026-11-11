// 016: vue templates ban deprecated legacy native is attributes.
// Adapted from no-deprecated-html-element-is.js; implementation lives in this file.
// Source and exceptions: approved.md. Upstream MIT notices: ../../UPSTREAM-LICENSES.md.
// Fixed approved policy: [].
import require_index from "eslint-plugin-vue/dist/utils/index.js";
const utils = require_index.default;

export default {
    meta: {
        type: "problem",
        docs: { description: "vue templates ban deprecated legacy native is attributes." },
        schema: [],
        messages: {
            "unexpected": "The `is` attribute on HTML element are deprecated." + " Correct this violation while preserving comments, binding scope, and behavior."
        },
    },
    create(context) {

        function isValidElement(node) {
            return !utils.isHtmlWellKnownElementName(node.rawName) && !utils.isSvgWellKnownElementName(node.rawName) && !utils.isMathWellKnownElementName(node.rawName);
        }
        return utils.defineTemplateBodyVisitor(context, {
            "VAttribute[directive=true][key.name.name='bind'][key.argument.name='is']"(node) {
                if (isValidElement(node.parent.parent)) return;
                context.report({
                    node,
                    loc: node.loc,
                    messageId: "unexpected"
                });
            },
            "VAttribute[directive=false][key.name='is']"(node) {
                if (isValidElement(node.parent.parent) || node.value?.value.startsWith("vue:")) return;
                context.report({
                    node,
                    loc: node.loc,
                    messageId: "unexpected"
                });
            }
        });
    },
};
