// @description forbid Label components inside native forms
const findContainingForm = function (node) {
    for (let parent = node.parent; parent?.type === "VElement"; parent = parent.parent) {
        if (parent.rawName === "form") return parent;
    }

    return undefined;
};

export default {
    meta: {
        type: "problem",
        docs: {
            description: "forbid Label components inside native forms",
        },
        schema: [],
        messages: {
            forbidden: "Do not use <Label> inside <form>. Replace it with <FieldLabel> directly inside <Field>, preserving its text and for binding; import FieldLabel if needed.",
        },
        description: "Follow the no-labels-in-forms UI component structure and usage conventions.",
    },

    create(context) {
        const services = context.sourceCode.parserServices;

        if (!services.defineTemplateBodyVisitor) return {};

        return services.defineTemplateBodyVisitor({
            VElement(node) {
                if (node.rawName === "Label" && findContainingForm(node)) {
                    context.report({
                        loc: node.startTag.loc,
                        messageId: "forbidden",
                    });
                }
            },
        });
    },
};
