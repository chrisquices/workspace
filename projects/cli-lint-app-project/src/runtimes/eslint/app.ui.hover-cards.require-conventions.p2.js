// @description Follow the hover-cards UI component structure and usage conventions.
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import createComponentRules from "#eslint/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required"],
        },
    },
    {
        HoverCard: {
            flags: ["required", "blank-line-after-if-next-sibling"],
            children: [
                {
                    HoverCardTrigger: {
                        flags: ["required", "comment-source", "non-empty"],
                    },
                },
                {
                    BlankLine: {
                        flags: ["required"],
                    },
                },
                {
                    HoverCardContent: {
                        flags: ["required", "non-empty"],
                    },
                },
            ],
        },
    },
];

export default createUiConventionRule({
    description: "Follow the hover-cards UI component structure and usage conventions.",
}, createComponentRules(structure));
