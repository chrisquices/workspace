import { createUiConventionRule } from "#eslint/helpers/combine-ui-rules.js";
import createComponentRules from "#eslint/helpers/create-component-rules.js";

export const structure = [
    {
        Kbd: {
            flags: ["required", "single-liner", "non-empty", "blank-line-after-if-next-sibling"],
        },
    },
];

export const groupStructure = [
    {
        KbdGroup: {
            flags: ["required"],
            children: [
                {
                    Kbd: {
                        flags: ["required", "repeatable"],
                    },
                },
            ],
        },
    },
];

export default createUiConventionRule(
    {
        description: "Follow the kbds UI component structure and usage conventions.",
    },
    createComponentRules(structure),
    createComponentRules(groupStructure, {
        propsScope: "root",
    }),
);
