// @description Match a typed project-local component ref constant to its template ref name, including any instance suffix.
import { isKeyword, isStrictBindReservedWord } from "@babel/helper-validator-identifier";
import vueParser from "vue-eslint-parser";
import { componentRefName, matchesComponentRef } from "#eslint/component-ref-name.js";
import { getModuleScope } from "#eslint/get-module-scope.js";
import { resolveVariableBinding } from "#eslint/resolve-variable-binding.js";
import { isProjectVueImport } from "#eslint/get-imported-vue-component-roots.js";

function isVueTemplateRef(callee, source) {
    const member = callee.type === "MemberExpression" && !callee.computed && callee.property.name === "useTemplateRef";
    const id = member ? callee.object : callee;

    if (id.type !== "Identifier") return false;

    const definition = resolveVariableBinding(id, source)?.defs[0];

    if (definition?.parent?.source?.value !== "vue") {
        return false;
    }

    return member ? definition.node.type === "ImportNamespaceSpecifier" : definition.node.imported?.name === "useTemplateRef";
}

export default {
    meta: {
        type: "suggestion",
        description: "Match a typed project-local component ref constant to its template ref name, including any instance suffix.",
        fixable: "code",
        schema: [],
        messages: {
            name: "Rename {{actual}} to {{expected}} to match {{component}}. Update its script and template references.",
        },
    },

    create(context) {
        const source = context.sourceCode;
        const template = source.ast.templateBody;

        return {
            'VariableDeclarator[parent.kind="const"][id.type="Identifier"][init.type="CallExpression"]'(node) {
                const call = node.init;
                const type = call.typeArguments?.params[0];
                const instance = type?.type === "TSArrayType" ? type.elementType : type;

                if (instance?.type !== "TSTypeReference" || instance.typeName.name !== "InstanceType") {
                    return;
                }

                const query = instance.typeArguments?.params[0];

                if (query?.type !== "TSTypeQuery" || !isVueTemplateRef(call.callee, source)) {
                    return;
                }

                const id = query.exprName;

                if (id.type !== "Identifier") return;

                const definition = resolveVariableBinding(id, source)?.defs[0];

                if (definition?.node.type !== "ImportDefaultSpecifier"
                    && !(definition?.node.type === "ImportSpecifier" && definition.node.imported.name === "default")) {
                    return;
                }

                if (!isProjectVueImport(context, definition.parent.source.value)) {
                    return;
                }

                const component = id.name;
                const base = componentRefName(component);
                const key = call.arguments[0];
                let name;

                if (key?.type === "Literal") {
                    name = key.value;
                } else if (key?.type === "TemplateLiteral" && !key.expressions.length) {
                    name = key.quasis[0].value.cooked;
                }

                const validKey = typeof name === "string" && matchesComponentRef(name, base);
                const actual = node.id.name;

                if (!validKey && matchesComponentRef(actual, base)) {
                    return;
                }

                const expected = validKey ? name : base;

                if (actual === expected) return;

                context.report({
                    node: node.id,
                    messageId: "name",
                    data: {
                        actual: actual,
                        expected: expected,
                        component: component,
                    },

                    fix(fixer) {
                        if (!validKey) return null;

                        const binding = getModuleScope(source).set.get(actual);

                        if (node.parent.parent.type !== "Program" || binding?.defs.length !== 1 || binding.defs[0].node !== node) {
                            return null;
                        }

                        if (isKeyword(expected) || isStrictBindReservedWord(expected, true)) {
                            return null;
                        }

                        const scripts = source.parserServices
                            .getDocumentFragment().children
                            .filter(function (el) { return (el.name === "script"); });

                        if (scripts.length !== 1 || !scripts[0].startTag.attributes.some(function (attr) { return (attr.key.name === "setup"); })) {
                            return null;
                        }

                        const tokens = [
                            ...source.getTokens(source.ast),
                            ...(template
                                ? source.parserServices
                                        .getTemplateBodyTokenStore()
                                        .getTokens(template)
                                : []),
                        ];

                        if (tokens.some(function (token) { return (token.type === "Identifier" && [expected, "eval"].includes(token.value)); })
                            || /\bv-bind\s*\(/u.test(source.text)) {
                            return null;
                        }

                        const ids = [
                            node.id,
                            ...binding.references
                                .filter(function (ref) { return (!ref.vueUsedInTemplate); })
                                .map(function (ref) { return (ref.identifier); }),
                        ];
                        let safe = true;

                        if (template) {
                            vueParser.AST.traverseNodes(template, {
                                enterNode(current) {
                                    if (current.type === "VElement") {
                                        const tag = current.rawName.split(".")[0];

                                        if (current.variables.some(function (local) { return (local.id.name === expected); })
                                            || (componentRefName(tag) === actual && tag !== component)) {
                                            safe = false;
                                        }
                                    }

                                    if (current.type === "VAttribute" && !current.directive && current.key.name === "ref"
                                        && [actual, expected].includes(current.value?.value) && call.arguments[0]?.value !== current.value.value) {
                                        safe = false;
                                    }

                                    if (current.type !== "VExpressionContainer") {
                                        return;
                                    }

                                    for (const ref of current.references) {
                                        if (ref.variable) {
                                            continue;
                                        }

                                        if (ref.id.name === expected) {
                                            safe = false;
                                        }

                                        if (ref.id.name === actual) {

                                            // Vue's same-name :prop shorthand also names the public prop.
                                            if (current.parent.type === "VAttribute" && current.parent.value === current
                                                && current.parent.key.range[1] >= ref.id.range[0]) {
                                                safe = false;
                                            }

                                            ids.push(ref.id);
                                        }
                                    }
                                },

                                leaveNode() {},
                            });
                        }

                        if (!safe) return null;

                        const edits = new Map();

                        for (const id of ids) {
                            if (source.getText(id) !== actual || id.parent?.type === "ExportSpecifier") {
                                return null;
                            }

                            const shorthand = id.parent?.type === "Property" && id.parent.shorthand;

                            edits.set(id.range[0], fixer.replaceText(id, shorthand ? actual + ": " + expected : expected));
                        }

                        return [...edits.values()];
                    },
                });
            },
        };
    },
};
