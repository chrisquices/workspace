// @description Follow the alerts UI component structure and usage conventions.
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import createComponentRules from "#eslint/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required"],
        },
    },
    {
        Alert: {
            flags: ["required", "blank-line-after-if-next-sibling"],
            children: [
                {
                    AlertTitle: {
                        flags: ["required", "comment-source", "single-liner"],
                    },
                },
                {
                    AlertDescription: {
                        flags: ["required", "comment-source", "single-liner"],
                    },
                },
            ],
        },
    },
];

export default createUiConventionRule({
    description: "Follow the alerts UI component structure and usage conventions.",
}, createComponentRules(structure));
