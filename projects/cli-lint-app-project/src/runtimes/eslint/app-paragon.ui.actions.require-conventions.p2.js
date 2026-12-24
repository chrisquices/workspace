// @description Require explicit controls, accessible labels, tooltips and title comments on Paragon actions.
import createComponentRules from "#eslint/create-component-rules.js";
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import { isProjectActionComponent } from "#eslint/get-imported-vue-component-roots.js";

export const settings = {
    projectActionAttributeOrder: ["v-if", "ref", "key", "type", "title", "aria-label", "tooltip", "disabled", "@trigger"],
};

export const structure = [
    {
        Comment: {
            flags: ["required", "title-case"],
        },
    },
    {
        Action: {
            flags: ["required", "comment-source:title"],
            attributes: {
                'ref': ["required"],
                'key': ["required"],
                'type': ["required", "non-empty"],
                'title': ["required", "non-empty", "title-case"],
                'aria-label': ["non-empty", "title-case"],
                'tooltip': ["required"],
                '@trigger': ["required"],
            },
        },
    },
];

const checks = createComponentRules(structure, {
    matchRoot: isProjectActionComponent,
});

export default createUiConventionRule({
    description: "Require explicit controls, accessible labels, tooltips and title comments on Paragon actions.",
}, {
    attributes: checks["require-valid-action-attributes"],
    comments: checks["require-valid-action-comments"],
    values: {
        meta: {
            messages: {
                booleanTooltip: "Write :tooltip=\"true\" or :tooltip=\"false\" explicitly.",
                emptyTrigger: "Provide a handler for @trigger.",
            },
        },

        create(context) {
            const source = context.sourceCode;

            return source.parserServices.defineTemplateBodyVisitor({
                VElement(node) {
                    if (!isProjectActionComponent(context, node)) {
                        return;
                    }

                    for (const attr of node.startTag.attributes) {
                        const arg = attr.key.argument;
                        const isTooltip = attr.directive
                            ? attr.key.name.name === "bind" && (arg?.rawName === "tooltip" || arg?.expression?.value === "tooltip")
                            : attr.key.rawName === "tooltip";

                        if (!isTooltip) continue;

                        const value = attr.value?.expression;

                        if (arg?.rawName !== "tooltip" || value?.type !== "Literal" || typeof value.value !== "boolean") {
                            context.report({
                                node: attr,
                                messageId: "booleanTooltip",
                            });
                        }
                    }

                    const trigger = node.startTag.attributes.find(function (attr) {
                        return (attr.directive && attr.key.name.name === "on"
                            && attr.key.argument?.name === "trigger");
                    });

                    if (trigger && !trigger.value?.expression) {
                        context.report({
                            node: trigger,
                            messageId: "emptyTrigger",
                        });
                    }
                },
            });
        },
    },
});
