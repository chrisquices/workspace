// @description Use functions instead of classes in headless code.
export default {
    meta: {
        type: "suggestion",
        description: "Use functions instead of classes in headless code.",
        schema: [],
        messages: {
            forbidden: "Use functions instead of classes in headless code.",
        },
    },

    create(context) {
        function reportClass(node) {
            context.report({
                node: node,
                messageId: "forbidden",
            });
        }

        return {
            ClassDeclaration: reportClass,
            ClassExpression: reportClass,
        };
    },
};
