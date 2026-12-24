// @description Follow the input-groups UI component structure and usage conventions.
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import createComponentRules from "#eslint/create-component-rules.js";

export const structure = [
    {
        InputGroup: {
            flags: ["required", "blank-line-between-children", "blank-line-after-if-next-sibling"],
            children: [
                {
                    InputGroupAddon: {
                        flags: ["optional", "repeatable"],
                    },
                },
                {
                    Group: {
                        flags: ["required", "one-of"],
                        children: [
                            {
                                InputGroupInput: {
                                    flags: ["required", "multi-liner-attributes"],
                                },
                            },
                            {
                                InputGroupTextarea: {
                                    flags: ["required", "single-liner"],
                                },
                            },
                        ],
                    },
                },
                {
                    InputGroupAddon: {
                        flags: ["optional", "repeatable"],
                    },
                },
            ],
        },
    },
];

export const buttonStructure = [
    {
        Comment: {
            flags: ["required"],
        },
    },
    {
        InputGroupButton: {
            flags: ["required", "comment-source", "multi-liner", "non-empty"],
        },
    },
];

export const textStructure = [
    {
        InputGroupText: {
            flags: ["required", "single-liner", "non-empty"],
        },
    },
];

export default createUiConventionRule(
    {
        description: "Follow the input-groups UI component structure and usage conventions.",
    },
    createComponentRules(structure),
    createComponentRules(buttonStructure),
    createComponentRules(textStructure),
);
