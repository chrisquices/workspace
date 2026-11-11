// T024: prefer-spread.
// Adapted from prefer-spread.js; implementation lives in this file.
// Source and exceptions: approved.md. Upstream MIT notices: ../../UPSTREAM-LICENSES.md.
// Fixed approved policy: [].
import { createRequire } from "node:module";
const require = createRequire(new URL("./lib/rules/prefer-spread.js", import.meta.resolve("eslint/package.json")));
const astUtils = require("./utils/ast-utils");
function isVariadicApplyCalling(node) {
    return (
        astUtils.isSpecificMemberAccess(node.callee, null, "apply") &&
        node.arguments.length === 2 &&
        node.arguments[1].type !== "ArrayExpression" &&
        node.arguments[1].type !== "SpreadElement"
    );
}
function isValidThisArg(expectedThis, thisArg, context) {
    if (!expectedThis) {
        return astUtils.isNullOrUndefined(thisArg);
    }
    return astUtils.equalTokens(expectedThis, thisArg, context);
}

export default {
    meta: {
        type: "suggestion",
        docs: { description: "prefer-spread." },
        schema: [],
        messages: {
            "preferSpread": "Use the spread operator instead of '.apply()'." + " Correct this violation while preserving comments, binding scope, and behavior."
        },
    },
    create(context) {

        const sourceCode = context.sourceCode;

        return {
            CallExpression(node) {
                if (!isVariadicApplyCalling(node)) {
                    return;
                }

                const applied = astUtils.skipChainExpression(
                    astUtils.skipChainExpression(node.callee).object,
                );
                const expectedThis =
                    applied.type === "MemberExpression" ? applied.object : null;
                const thisArg = node.arguments[0];

                if (isValidThisArg(expectedThis, thisArg, sourceCode)) {
                    context.report({
                        node,
                        messageId: "preferSpread"
                    });
                }
            },
        };
    },
};
