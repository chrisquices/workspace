// @description Put attributes on separate lines for project-local components with three or more attributes.
import { checkAttributeLayout } from "#eslint/check-component-layout.js";
import { isProjectVueComponent } from "#eslint/get-imported-vue-component-roots.js";

const entry = {
    attributeMultilineAt: 3,
};

export default {
    meta: {
        type: "layout",
        description: "Put attributes on separate lines for project-local components with three or more attributes.",
        schema: [],
        fixable: "whitespace",
        messages: {
            multiLineAttributes: "Put each attribute of <{{element}}> on its own indented line because it has three or more attributes. Keep the closing bracket on the last attribute line.",
        },
    },

    create(context) {
        return context.sourceCode.parserServices.defineTemplateBodyVisitor({
            VElement(node) {
                if (node.startTag.attributes.length < entry.attributeMultilineAt || !isProjectVueComponent(context, node)) {
                    return;
                }

                checkAttributeLayout(context, {
                    node: node,
                    entry: entry,
                });
            },
        });
    },
};
