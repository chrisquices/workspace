// @description Ban VueUse createReusableTemplate in app Vue scripts.
import { getStaticPropertyName } from "#eslint/get-static-property-name.js";
import { resolveImportOrigin } from "#eslint/resolve-import-origin.js";

export default {
    meta: {
        type: "problem",
        description: "Ban VueUse createReusableTemplate in app Vue scripts.",
        schema: [],
        messages: {
            reusableTemplate: "createReusableTemplate is forbidden. Extract reusable markup into a dedicated Vue component with explicit props and emits. If the markup is used only once, inline it directly in the template.",
        },
    },

    create(context) {
        function checkNamespaceProperty(property, owner) {
            if (getStaticPropertyName(property) !== "createReusableTemplate") {
                return;
            }

            const origin = resolveImportOrigin(owner, context.sourceCode);

            if (origin?.source === "@vueuse/core" && origin.name === "*") {
                context.report({
                    node: property,
                    messageId: "reusableTemplate",
                });
            }
        }

        return {
            ImportSpecifier(node) {
                if (node.parent.source.value !== "@vueuse/core" || node.parent.importKind === "type" || node.importKind === "type") {
                    return;
                }

                if ((node.imported.name ?? node.imported.value) === "createReusableTemplate") {
                    context.report({
                        node: node,
                        messageId: "reusableTemplate",
                    });
                }
            },

            MemberExpression(node) {
                checkNamespaceProperty(node, node.object);
            },

            VariableDeclarator(node) {
                if (node.id.type !== "ObjectPattern" || !node.init) {
                    return;
                }

                for (const property of node.id.properties) {
                    checkNamespaceProperty(property, node.init);
                }
            },
        };
    },
};
