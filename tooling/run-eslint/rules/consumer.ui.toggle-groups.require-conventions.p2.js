import { createUiConventionRule } from "#eslint/helpers/combine-ui-rules.js";
import createComponentRules from "#eslint/helpers/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required"],
        },
    },
    {
        ToggleGroup: {
            flags: ["required", "blank-line-after-if-next-sibling"],
            children: [
                {
                    Comment: {
                        flags: ["required"],
                    },
                },
                {
                    ToggleGroupItem: {
                        flags: ["required", "repeatable", "comment-source", "non-empty", "multi-liner"],
                    },
                },
            ],
        },
    },
];

export default createUiConventionRule({
    description: "Follow the toggle-groups UI component structure and usage conventions.",
}, createComponentRules(structure));
