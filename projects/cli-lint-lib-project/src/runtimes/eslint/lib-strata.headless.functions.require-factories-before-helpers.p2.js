// @description Place exported headless factories before module-level helpers.
import { isHeadlessFactory } from "#eslint/is-headless-factory.js";

export default {
    meta: {
        type: "suggestion",
        description: "Place exported headless factories before module-level helpers.",
        schema: [],
        messages: {
            order: "Move module-level helper \"{{name}}\" below the exported factory declarations. Keep function ordering inside each factory unchanged.",
        },
    },

    create(context) {
        return {
            Program(node) {
                const functions = [];

                for (const statement of node.body) {
                    const declaration = ["ExportNamedDeclaration", "ExportDefaultDeclaration"].includes(statement.type)
                        ? statement.declaration
                        : statement;

                    if (!declaration) continue;

                    if (["FunctionDeclaration", "TSDeclareFunction"].includes(declaration.type)) {
                        functions.push({
                            node: declaration,
                            name: declaration.id?.name ?? "default",
                        });
                    } else if (declaration.type === "VariableDeclaration") {
                        for (const variable of declaration.declarations) {
                            if (variable.id.type === "Identifier" && ["FunctionExpression", "ArrowFunctionExpression"].includes(variable.init?.type)) {
                                functions.push({
                                    node: variable.init,
                                    name: variable.id.name,
                                });
                            }
                        }
                    }
                }

                const factories = functions.filter(function (entry) { return (isHeadlessFactory(entry.node, context)); });

                if (!factories.length) return;

                const lastFactory = factories.at(-1).node;
                const factoryNames = new Set(factories.map(function (entry) { return (entry.name); }));

                for (const entry of functions) {
                    if (isHeadlessFactory(entry.node, context) || entry.node.range[0] > lastFactory.range[0]) {
                        continue;
                    }

                    if (entry.node.type === "TSDeclareFunction" && factoryNames.has(entry.name)) {
                        continue;
                    }

                    context.report({
                        node: entry.node.id ?? entry.node,
                        messageId: "order",
                        data: {
                            name: entry.name,
                        },
                    });
                }
            },
        };
    },
};
