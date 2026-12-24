// @description Use named declarations for assigned arrows and ordinary inline callbacks, except Vue computed accessors.
import { resolveImportOrigin } from "#eslint/resolve-import-origin.js";
import { getStaticPropertyName } from "#eslint/get-static-property-name.js";
import { unwrapExpression } from "#eslint/unwrap-expression.js";

export default {
    meta: {
        type: "suggestion",
        description: "Use ordinary functions except for Vue computed getters and setters.",
        fixable: "code",
        schema: [],
        messages: {
            forbidden: "Replace this arrow with an ordinary function. Preserve parameters, type annotations, async behavior, comments, and the return value. Expression bodies require an explicit return. Vue computed getters and setters may use arrows.",
            lexical: "This arrow depends on {{bindings}} from its surrounding scope. Rewrite it as an ordinary function while preserving that behavior. Capture surrounding values or restructure the code as needed. Vue computed getters and setters may use arrows.",
        },
    },

    create(context) {
        const sourceCode = context.sourceCode;
        const computedCallbacks = new WeakSet();
        const lexicalBindings = new WeakMap();

        function markLexicalBinding(node, binding) {
            let scope = sourceCode.getScope(node);

            while (scope) {
                if (scope.type === "class-field-initializer" || scope.type === "class-static-block") {
                    return;
                }

                if (scope.type === "function") {
                    if (scope.block.type !== "ArrowFunctionExpression") {
                        return;
                    }

                    const bindings = lexicalBindings.get(scope.block) ?? new Set();

                    bindings.add(binding);
                    lexicalBindings.set(scope.block, bindings);
                }

                scope = scope.upper;
            }
        }

        function declarationFor(node) {
            const variable = node.parent;

            if (variable.type !== "VariableDeclarator" || variable.init !== node) {
                return null;
            }

            const declaration = variable.parent;

            if (variable.id.type !== "Identifier" || variable.id.typeAnnotation
                || declaration.kind !== "const" || declaration.declarations.length !== 1) {
                return null;
            }

            const statement = declaration.parent.type === "ExportNamedDeclaration" ? declaration.parent : declaration;
            const container = statement.parent;

            if (container.type !== "Program" && container.type !== "BlockStatement") {
                return null;
            }

            if (container.type === "Program" && container.sourceType !== "module") {
                return null;
            }

            if (container.type === "BlockStatement" && !["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression"].includes(container.parent.type)) {
                return null;
            }

            // A hoisted declaration must not change a visible earlier read or a later write.
            const [binding] = sourceCode.getDeclaredVariables(variable);

            if (!binding || binding.defs.length !== 1 || binding.references.some(function (ref) {
                return !ref.init && (ref.isWrite() || ref.identifier.range[0] < declaration.range[0]);
            })) {
                return null;
            }

            if (sourceCode
                .getCommentsInside(declaration)
                .some(function (comment) {
                    return comment.range[0] < node.range[0] || comment.range[1] > node.range[1];
                })) {
                return null;
            }

            return declaration;
        }

        return {
            'CallExpression'(node) {
                const callee = unwrapExpression(node.callee);

                if (callee?.type === "Identifier" && callee.name === "eval") {
                    markLexicalBinding(node, "direct eval scope");
                }

                const binding = resolveImportOrigin(callee, sourceCode);

                if (binding?.source !== "vue" || binding.name !== "computed") {
                    return;
                }

                const argument = unwrapExpression(node.arguments[0]);

                if (argument?.type === "ArrowFunctionExpression") {
                    computedCallbacks.add(argument);
                } else if (argument?.type === "ObjectExpression") {
                    for (const property of argument.properties) {
                        if (property.type !== "Property" || property.kind !== "init" || !["get", "set"].includes(getStaticPropertyName(property))) {
                            continue;
                        }

                        const callback = unwrapExpression(property.value);

                        if (callback?.type === "ArrowFunctionExpression") {
                            computedCallbacks.add(callback);
                        }
                    }
                }
            },

            'ThisExpression'(node) {
                markLexicalBinding(node, "this");
            },

            'Super'(node) {
                markLexicalBinding(node, "super");
            },

            'MetaProperty'(node) {
                if (node.meta.name === "new" && node.property.name === "target") {
                    markLexicalBinding(node, "new.target");
                }
            },

            'ArrowFunctionExpression:exit'(node) {
                if (computedCallbacks.has(node)) {
                    return;
                }

                const bindings = new Set(lexicalBindings.get(node));
                const scope = sourceCode.getScope(node);

                if (scope.through.some(function (reference) {
                    return reference.identifier.name === "arguments" && reference.isValueReference !== false;
                })) {
                    bindings.add("arguments");
                }

                context.report({
                    node: node,
                    messageId: bindings.size ? "lexical" : "forbidden",
                    data: {
                        bindings: [...bindings].join(", "),
                    },

                    fix(fixer) {
                        if (bindings.size) {
                            return null;
                        }

                        const declaration = declarationFor(node);
                        const inline = node.parent.type === "CallExpression" && node.parent.arguments.includes(node);

                        if (!declaration && !inline) {
                            return null;
                        }

                        const firstToken = sourceCode.getFirstToken(node);
                        const parameterStart = node.async ? firstToken.range[1] : node.range[0];
                        const firstParameterToken = node.async ? sourceCode.getTokenAfter(firstToken) : firstToken;
                        const arrowToken = sourceCode.getTokenBefore(node.body, {
                            filter: function (token) {
                                return token.value === "=>";
                            },
                        });
                        let parameters = sourceCode.text
                            .slice(parameterStart, arrowToken.range[0])
                            .trim();

                        if (firstParameterToken.range[0] === node.params[0]?.range[0] && !node.typeParameters) {
                            parameters = `(${parameters})`;
                        }

                        const name = declaration ? node.parent.id.name : "";
                        const head = `${node.async ? "async " : ""}function ${name}${parameters}`;
                        const body = sourceCode.text
                            .slice(arrowToken.range[1], node.range[1])
                            .trim();
                        const functionBody = node.body.type === "BlockStatement" ? body : `{ return (${body}); }`;

                        return fixer.replaceText(declaration ?? node, `${head} ${functionBody}`);
                    },
                });
            },
        };
    },
};
