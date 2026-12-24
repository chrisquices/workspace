// @description Use the host element’s document and window instead of browser globals.
import { isHeadlessFactory } from "#eslint/is-headless-factory.js";
import { getLiteralMemberName } from "#eslint/get-static-property-name.js";

function unwrap(node) {
    while (node && ["TSAsExpression", "TSTypeAssertion", "TSNonNullExpression", "TSSatisfiesExpression", "ChainExpression"].includes(node.type)) node = node.expression;
    return node;
}

function isHostGlobal(name) {
    return name === "document" || name === "window";
}

export default {
    meta: {
        type: "suggestion",
        description: "Use the host element’s document and window instead of browser globals.",
        schema: [],
        messages: {
            host: "Use the host element's ownerDocument or its defaultView instead of global {{name}}.",
        },
    },

    create(context) {
        const source = context.sourceCode;
        const reported = new Set();

        function report(node, name) {
            if (reported.has(node)) return;

            reported.add(node);
            context.report({
                node: node,
                messageId: "host",
                data: {
                    name: name,
                },
            });
        }

        function validateFactory(factory) {
            if (!isHeadlessFactory(factory, context)) {
                return;
            }

            for (const scope of source.scopeManager.scopes) {
                for (const reference of scope.references) {
                    const identifier = reference.identifier;

                    if (reference.isValueReference === false || reference.resolved?.defs.length
                        || identifier.range[0] <= factory.body.range[0] || identifier.range[1] >= factory.body.range[1]) {
                        continue;
                    }

                    if (isHostGlobal(identifier.name)) {
                        report(identifier, identifier.name);

                        continue;
                    }

                    if (!["globalThis", "self"].includes(identifier.name)) {
                        continue;
                    }

                    let expression = identifier;

                    while (unwrap(expression.parent) === identifier) expression = expression.parent;
                    const parent = expression.parent;

                    if (parent.type === "MemberExpression" && parent.object === expression) {
                        const name = getLiteralMemberName(parent);

                        if (isHostGlobal(name)) {
                            report(parent, name);
                        }
                    }

                    let pattern;

                    if (parent.type === "VariableDeclarator" && parent.init === expression) {
                        pattern = parent.id;
                    } else if (parent.type === "AssignmentExpression" && parent.right === expression) {
                        pattern = parent.left;
                    }

                    if (pattern?.type !== "ObjectPattern") {
                        continue;
                    }

                    for (const property of pattern.properties) {
                        if (property.type !== "Property") {
                            continue;
                        }

                        const name = property.computed ? property.key.value : property.key.name ?? property.key.value;

                        if (isHostGlobal(name)) {
                            report(property, name);
                        }
                    }
                }
            }
        }

        return {
            'FunctionDeclaration:exit': validateFactory,
            'FunctionExpression:exit': validateFactory,
            'ArrowFunctionExpression:exit': validateFactory,
        };
    },
};
