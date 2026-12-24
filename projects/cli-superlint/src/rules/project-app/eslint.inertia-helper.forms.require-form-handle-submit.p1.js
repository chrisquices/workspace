// @description require handleSubmit in every Inertia Helper form
import { propertyName, formDefinition } from "#eslint/inertia-helper.js";

const description = "require handleSubmit in every Inertia Helper form";

export default {
    meta: {
        type: "problem",
        description: description,
        docs: {
            description: description,
        },
        schema: [],
        messages: {
            handleSubmit: "useInertiaHelperForm requires a handleSubmit() method.",
        },
    },

    create(context) {
        return {
            CallExpression(node) {
                const definition = formDefinition(context.sourceCode, node);

                if (definition?.type !== "ObjectExpression") {
                    return;
                }

                const hasHandleSubmit = definition.properties.some(function (property) { return (property.type === "Property" && propertyName(property) === "handleSubmit"); });

                if (!hasHandleSubmit) {
                    context.report({
                        node: definition,
                        messageId: "handleSubmit",
                    });
                }
            },
        };
    },
};
