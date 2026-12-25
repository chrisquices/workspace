// @description Name every Inertia Helper form with a camelCase action, subject and suffix.
import { resolveImportOrigin } from "#eslint/resolve-import-origin.js";
import { formSuffix, isInertiaHelperFormImport } from "#eslint/inertia-helper.js";
import { unwrapExpression } from "#eslint/unwrap-expression.js";

export default {
    meta: {
        type: "suggestion",
        description: "Name every Inertia Helper form with a camelCase action, subject and suffix.",
        schema: [],
        messages: {
            selected: "Inertia Helper form \"{{name}}\" must not contain the subject word Selected. Name the subject itself and use singular or plural to express item count, such as deleteFileAlertDialog or deleteFilesAlertDialog. Rename manually, update all references and the owning region title where appropriate, and avoid binding collisions. Preserve behavior; selection-state objects such as selectedItems are outside this rule.",
            name: "Include an action and a nonempty subject before the suffix in {{name}}, for example editUserForm or editUserSheet. Rename manually and update all references.",
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;

        return {
            VariableDeclarator(node) {
                const call = unwrapExpression(node.init);

                if (node.id.type !== "Identifier" || call?.type !== "CallExpression") {
                    return;
                }

                const factory = resolveImportOrigin(call.callee, sourceCode);

                if (!isInertiaHelperFormImport(factory)) {
                    return;
                }

                const name = node.id.name;
                const suffix = formSuffix(name);

                if (!suffix) return;

                const stem = name.slice(0, -suffix.length);
                const words = stem.match(/[A-Z]+(?=[A-Z][a-z]|[0-9]|$)|[A-Z]?[a-z]+|[0-9]+/gu) ?? [];

                if (words.some(function (word) { return (word.toLowerCase() === "selected"); })) {
                    context.report({
                        node: node.id,
                        messageId: "selected",
                        data: {
                            name: name,
                        },
                    });

                    return;
                }

                if (/^[a-z]+(?:[A-Z][a-z0-9]*)+$/u.test(stem)) {
                    return;
                }

                context.report({
                    node: node.id,
                    messageId: "name",
                    data: {
                        name: name,
                    },
                });
            },
        };
    },
};
