// @description Prefix project-local component keys with the kebab-case component name.
import casing from "eslint-plugin-vue/dist/utils/casing.js";
import vueUtils from "eslint-plugin-vue/dist/utils/index.js";
import { getInlinePropsType } from "#eslint/get-inline-props-type.js";
import { isProjectVueComponent } from "#eslint/get-imported-vue-component-roots.js";
import { getStaticPropertyName } from "#eslint/get-static-property-name.js";
import { getStaticTemplateValue } from "#eslint/get-static-template-value.js";
import { getUnreassignedVariableInitializer } from "#eslint/get-unreassigned-variable-initializer.js";
import { getVuePropsMacroName } from "#eslint/get-vue-props-macro-name.js";

const utils = vueUtils.default;
const noUndefinedReferences = new Set();

function componentPrefix(context, node) {
    if (!isProjectVueComponent(context, node)) return null;

    return casing.kebabCase(node.rawName
        .replaceAll(".", "-")
        .replace(
            /([A-Z]+)(?=[A-Z][a-z]|$)/gu,
            function (word) {
                return (word[0] + word
                    .slice(1)
                    .toLowerCase());
            },
        ),
    );
}

// The known leading text also lets us distinguish sibling keys before fixing.
function keyText(expression) {
    const value = getStaticTemplateValue(expression, noUndefinedReferences);

    if (typeof value === "string" || typeof value === "number") {
        return {
            head: String(value),
            exact: true,
        };
    }

    if (expression?.type === "TemplateLiteral") {
        return {
            head: expression.quasis[0].value.cooked,
            exact: false,
        };
    }

    if (expression?.type === "BinaryExpression" && expression.operator === "+") {
        const left = expression.left;

        if (typeof getStaticTemplateValue(left, noUndefinedReferences) === "string" || left.type === "TemplateLiteral"
            || (left.type === "BinaryExpression" && left.operator === "+")) {
            return {
                head: keyText(left).head,
                exact: false,
            };
        }
    }

    return {
        head: "",
        exact: false,
    };
}

function attributeText(attr) {
    return attr.directive
        ? keyText(attr.value?.expression)
        : {
                head: attr.value?.value ?? "",
                exact: true,
            };
}

function staticKey(attr) {
    return attr.directive ? getStaticTemplateValue(attr.value?.expression, noUndefinedReferences) : attr.value?.value ?? "";
}

function canOverlap(first, second) {
    if (first.head === second.head) return true;

    return (!first.exact && second.head.startsWith(first.head)) || (!second.exact && first.head.startsWith(second.head));
}

function hasCollision(context, element, proposed) {
    for (const sibling of element.parent.children) {
        if (sibling.type !== "VElement" || sibling === element) {
            continue;
        }

        const key = utils.getAttribute(sibling, "key") ?? utils.getDirective(sibling, "bind", "key");

        if (!key) {
            if (sibling.startTag.attributes.some(function (a) {
                return (a.directive && a.key.name.name === "bind"
                    && a.key.argument?.type !== "VIdentifier");
            })) {
                return true;
            }

            continue;
        }

        const other = attributeText(key);

        if (canOverlap(proposed, other)) return true;

        const prefix = componentPrefix(context, sibling);

        if (prefix && !other.head.startsWith(prefix)
            && canOverlap(proposed, {
                head: prefix + "-" + other.head,
                exact: other.exact,
            })) {
            return true;
        }
    }

    return false;
}

function isRequiredPrimitiveProp(expression, source) {
    if (expression?.type !== "MemberExpression" || expression.optional) {
        return false;
    }

    const call = getUnreassignedVariableInitializer(expression.object, source)?.expression;

    if (call?.type !== "CallExpression" || getVuePropsMacroName(call.callee, source) !== "defineProps") {
        return false;
    }

    const name = getStaticPropertyName(expression);

    return getInlinePropsType(call)?.members.some(function (member) {
        return (member.type === "TSPropertySignature"
            && !member.optional && name !== null && getStaticPropertyName(member) === name
            && ["TSStringKeyword", "TSNumberKeyword"].includes(member.typeAnnotation?.typeAnnotation.type));
    }) ?? false;
}

export default {
    meta: {
        type: "suggestion",
        description: "Prefix project-local component keys with the kebab-case component name.",
        fixable: "code",
        schema: [],
        messages: {
            prefix: "Start the key of <{{component}}> with \"{{prefix}}\". Preserve the part that distinguishes each instance.",
            duplicate: "Give <{{component}}> a distinct key. A sibling already uses \"{{key}}\".",
        },
    },

    create(context) {
        const source = context.sourceCode;

        return source.parserServices.defineTemplateBodyVisitor({
            VElement(node) {
                const attr = utils.getAttribute(node, "key") ?? utils.getDirective(node, "bind", "key");

                if (!attr) return;

                const prefix = componentPrefix(context, node);

                if (!prefix) return;

                const current = attributeText(attr);

                if (current.exact && node.parent.children.some(function (sibling) {
                    if (sibling === node || sibling.type !== "VElement") {
                        return false;
                    }

                    const key = utils.getAttribute(sibling, "key") ?? utils.getDirective(sibling, "bind", "key");

                    if (!key) return false;

                    return staticKey(key) === staticKey(attr);
                })) {
                    context.report({
                        node: attr,
                        messageId: "duplicate",
                        data: {
                            component: node.rawName,
                            key: current.head,
                        },
                    });

                    return;
                }

                if (current.head.startsWith(prefix)) return;

                context.report({
                    node: attr,
                    messageId: "prefix",
                    data: {
                        component: node.rawName,
                        prefix: prefix,
                    },

                    fix(fixer) {
                        const start = prefix + "-";

                        if (hasCollision(context, node, {
                            head: start + current.head,
                            exact: current.exact,
                        })) {
                            return null;
                        }

                        if (!attr.directive) {
                            if (!attr.value) {
                                return fixer.insertTextAfter(attr, "=\"" + start + "\"");
                            }

                            const offset = /^["']/u.test(source.getText(attr.value)) ? 1 : 0;
                            const position = attr.value.range[0] + offset;

                            return fixer.insertTextBeforeRange([position, position], start);
                        }

                        const expr = attr.value?.expression;

                        if (!expr || !/^["']/u.test(source.getText(attr.value))) {
                            return null;
                        }

                        const raw = source.getText(expr);

                        if (expr.type === "TemplateLiteral" || (expr.type === "Literal" && typeof expr.value === "string")) {
                            if (!/^["'`]/u.test(raw)) {
                                return null;
                            }

                            const position = expr.range[0] + 1;

                            return fixer.insertTextBeforeRange([position, position], start);
                        }

                        if (expr.type !== "Literal" || typeof expr.value !== "number") {
                            if (!isRequiredPrimitiveProp(expr, source)) {
                                return null;
                            }
                        }

                        return fixer.replaceText(expr, "`" + start + "${" + raw + "}`");
                    },
                });
            },
        });
    },
};
