// @description Use PascalCase for Vue component names.
import require_index from "eslint-plugin-vue/dist/utils/index.js";
import require_casing from "eslint-plugin-vue/dist/utils/casing.js";

const utils = require_index.default;
const allowedCaseOptions = ["PascalCase", "kebab-case"];

function canConvert(node) {
    return node.type === "Literal" || (node.type === "TemplateLiteral" && node.expressions.length === 0 && node.quasis.length === 1);
}

export default {
    meta: {
        type: "suggestion",
        description: "Use PascalCase for Vue component names.",
        schema: [],
        messages: {
            incorrectCase: "Property name \"{{value}}\" is not {{caseType}}." + " Correct this violation while preserving comments, binding scope, and behavior.",
        },
    },

    create(context) {
        const ruleOptions = ["PascalCase"];
        const options = ruleOptions[0];
        const caseType = allowedCaseOptions.includes(options) ? options : "PascalCase";

        function checkName(node) {
            let nodeValue;

            if (node.type === "TemplateLiteral") {
                const quasis = node.quasis[0];

                nodeValue = quasis.value.cooked;
            } else {
                nodeValue = String(node.value);
            }

            if (!require_casing.getChecker(caseType)(nodeValue)) {
                context.report({
                    node: node,
                    data: {
                        value: nodeValue,
                        caseType: caseType,
                    },
                    messageId: "incorrectCase",
                });
            }
        }

        return utils.compositingVisitors(utils.executeOnCallVueComponent(
            context,
            function (node) {
                if (node.arguments.length !== 2) return;

                const argument = node.arguments[0];

                if (canConvert(argument)) {
                    checkName(argument);
                }
            },
        ), utils.executeOnVue(
            context,
            function (obj) {
                const node = utils.findProperty(obj, "name");

                if (!node || !canConvert(node.value)) {
                    return;
                }

                checkName(node.value);
            },
        ), utils.defineScriptSetupVisitor(context, {
            onDefineOptionsEnter(node) {
                if (node.arguments.length === 0) return;

                const define = node.arguments[0];

                if (define.type !== "ObjectExpression") {
                    return;
                }

                const nameNode = utils.findProperty(define, "name");

                if (!nameNode || !canConvert(nameNode.value)) {
                    return;
                }

                checkName(nameNode.value);
            },
        }));
    },
};
