// 032: Ban runtime exports in script setup.
// Adapted from no-export-in-script-setup.js; implementation lives in this file.
// Source and exceptions: approved.md. Upstream MIT notices: ../../UPSTREAM-LICENSES.md.
// Fixed approved policy: [].
import require_index from "eslint-plugin-vue/dist/utils/index.js";
const utils = require_index.default;

export default {
    meta: {
        type: "problem",
        docs: { description: "Ban runtime exports in script setup." },
        schema: [],
        messages: {
            "forbidden": "`<script setup>` cannot contain ES module exports." + " Correct this violation while preserving comments, binding scope, and behavior."
        },
    },
    create(context) {

        function verify(node, loc) {
            const tsNode = node;
            if (tsNode.exportKind === "type" || tsNode.type === "ExportNamedDeclaration" && tsNode.specifiers.length > 0 && tsNode.specifiers.every((spec) => spec.exportKind === "type")) return;
            context.report({
                node,
                loc,
                messageId: "forbidden"
            });
        }
        return utils.defineScriptSetupVisitor(context, {
            ExportAllDeclaration: (node) => verify(node, node.loc),
            ExportDefaultDeclaration: (node) => verify(node, node.loc),
            ExportNamedDeclaration: (node) => {
                verify(node, node.declaration ? context.sourceCode.getFirstToken(node).loc : node.loc);
            }
        });
    },
};
