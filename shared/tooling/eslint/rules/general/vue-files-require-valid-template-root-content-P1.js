// 069: Require valid template root content.
// Adapted from valid-template-root.js; implementation lives in this file.
// Source and exceptions: approved.md. Upstream MIT notices: ../../UPSTREAM-LICENSES.md.
// Fixed approved policy: [].
import require_index from "eslint-plugin-vue/dist/utils/index.js";
const utils = require_index.default;

export default {
    meta: {
        type: "problem",
        docs: { description: "Require valid template root content." },
        schema: [],
        messages: {
            "emptySrc": "The template root with 'src' attribute is required to be empty." + " Correct this violation while preserving comments, binding scope, and behavior.",
            "noChild": "The template requires child element." + " Correct this violation while preserving comments, binding scope, and behavior."
        },
    },
    create(context) {

        const sourceCode = context.sourceCode;
        return { Program(program) {
            const element = program.templateBody;
            if (element == null) return;
            const hasSrc = utils.hasAttribute(element, "src");
            const rootElements = [];
            for (const child of element.children) if (sourceCode.getText(child).trim() !== "") rootElements.push(child);
            if (hasSrc && rootElements.length > 0) for (const element of rootElements) context.report({
                node: element,
                loc: element.loc,
                messageId: "emptySrc"
            });
            else if (!hasSrc && rootElements.length === 0) context.report({
                node: element,
                loc: element.loc,
                messageId: "noChild"
            });
        } };
    },
};
