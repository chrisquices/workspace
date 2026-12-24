// @description require submit in every Inertia Helper form
import { propertyName, formDefinition } from "#eslint/inertia-helper.js";

const description = "require submit in every Inertia Helper form";

export default {
    meta: {
        type: "problem",
        description: description,
        docs: {
            description: description,
        },
        schema: [],
        messages: {
            submit: "useInertiaHelperForm requires a submit() method.",
        },
    },

    create(context) {
        return {
            CallExpression(node) {
                const definition = formDefinition(context.sourceCode, node);

                if (definition?.type !== "ObjectExpression") {
                    return;
                }

                const hasSubmit = definition.properties.some(function (property) { return (property.type === "Property" && propertyName(property) === "submit"); });

                if (!hasSubmit) {
                    context.report({
                        node: definition,
                        messageId: "submit",
                    });
                }
            },
        };
    },
};
