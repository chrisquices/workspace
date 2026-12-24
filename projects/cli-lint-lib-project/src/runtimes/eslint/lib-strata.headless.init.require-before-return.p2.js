// @description End each headless factory with init, a blank line, and an object return outside regions.
import { isHeadlessFactory } from "#eslint/is-headless-factory.js";

export default {
    meta: {
        type: "suggestion",
        description: "End each headless factory with init, a blank line, and an object return outside regions.",
        schema: [],
        messages: {
            ending: "End the factory with init(); immediately followed by return {…};. Move other statements before this final pair while preserving initialization behavior.",
            spacing: "Separate init(); and return {…}; with exactly one blank line and no intervening comments.",
            trailing: "The return must be the final content before the factory's closing brace. Move comments, including region markers, before init();.",
            region: "Close all factory regions before the final init(); call. Keep init(); and the returned handle outside regions.",
        },
    },

    create(context) {
        function validateFactory(node) {
            if (!isHeadlessFactory(node, context)) return;

            const statements = node.body.body;
            const last = statements.at(-1);
            const penultimate = statements.at(-2);
            const hasFinalPair = last?.type === "ReturnStatement"
                && last.argument?.type === "ObjectExpression"
                && penultimate?.type === "ExpressionStatement"
                && penultimate.expression.type === "CallExpression"
                && !penultimate.expression.optional
                && penultimate.expression.callee.type === "Identifier"
                && penultimate.expression.callee.name === "init"
                && penultimate.expression.arguments.length === 0;

            if (!hasFinalPair) {
                context.report({
                    node: last ?? node,
                    messageId: "ending",
                });

                return;
            }

            const gap = context.sourceCode.text.slice(penultimate.range[1], last.range[0]);

            if (!/^\s*$/.test(gap) || last.loc.start.line - penultimate.loc.end.line !== 2) {
                context.report({
                    node: last,
                    messageId: "spacing",
                });
            }

            const closingBrace = context.sourceCode.getLastToken(node.body);
            const trailing = context.sourceCode.text.slice(last.range[1], closingBrace.range[0]);

            if (!/^\s*$/.test(trailing)) {
                context.report({
                    node: context.sourceCode.getTokenAfter(last, {
                        includeComments: true,
                    }),
                    messageId: "trailing",
                });
            }

            let depth = 0;

            for (const comment of context.sourceCode.getAllComments()) {
                if (comment.type !== "Line" || comment.range[0] <= node.body.range[0]
                    || comment.range[0] >= penultimate.range[0]) {
                    continue;
                }

                if (statements.some(function (statement) {
                    return (statement.range[0] <= comment.range[0]
                        && comment.range[1] <= statement.range[1]);
                })) {
                    continue;
                }

                if (/^\s*region\b/.test(comment.value)) {
                    depth++;
                } else if (/^\s*endregion\b/.test(comment.value)) {
                    depth = Math.max(0, depth - 1);
                }
            }

            const lateRegion = context.sourceCode
                .getAllComments()
                .some(function (comment) {
                    return (comment.type === "Line"
                        && comment.range[0] >= penultimate.range[0] && comment.range[1] < node.body.range[1]
                        && /^\s*(?:end)?region\b/.test(comment.value));
                });

            if (depth > 0 || lateRegion) {
                context.report({
                    node: penultimate,
                    messageId: "region",
                });
            }
        }

        return {
            FunctionDeclaration: validateFactory,
            FunctionExpression: validateFactory,
            ArrowFunctionExpression: validateFactory,
        };
    },
};
