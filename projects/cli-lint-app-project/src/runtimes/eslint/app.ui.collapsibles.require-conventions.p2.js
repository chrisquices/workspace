// @description Follow the collapsibles UI component structure and usage conventions.
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import createComponentRules from "#eslint/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required"],
        },
    },
    {
        Collapsible: {
            flags: ["required", "single-liner-attributes", "blank-line-after-if-next-sibling"],
            children: [
                {
                    CollapsibleTrigger: {
                        flags: ["optional", "comment-source", "non-empty", "single-liner-attributes"],
                    },
                },
                {
                    BlankLine: {
                        flags: ["required"],
                    },
                },
                {
                    CollapsibleContent: {
                        flags: ["required", "non-empty"],
                    },
                },
            ],
        },
    },
];

export default createUiConventionRule({
    description: "Follow the collapsibles UI component structure and usage conventions.",
}, createComponentRules(structure));
