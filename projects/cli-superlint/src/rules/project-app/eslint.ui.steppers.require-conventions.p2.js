// @description Follow the steppers UI component structure and usage conventions.
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import createComponentRules from "#eslint/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required"],
        },
    },
    {
        Stepper: {
            flags: ["required", "blank-line-between-children", "blank-line-after-if-next-sibling"],
            children: [
                {
                    StepperItem: {
                        flags: ["required", "repeatable", "blank-line-between-children"],
                        children: [
                            {
                                StepperTrigger: {
                                    flags: ["required"],
                                    children: [
                                        {
                                            StepperIndicator: {
                                                flags: ["required", "non-empty", "single-liner"],
                                            },
                                        },
                                        {
                                            StepperTitle: {
                                                flags: ["optional", "comment-source", "single-liner", "non-empty"],
                                            },
                                        },
                                        {
                                            StepperDescription: {
                                                flags: ["optional", "comment-source", "single-liner", "non-empty"],
                                            },
                                        },
                                    ],
                                },
                            },
                            {
                                StepperTitle: {
                                    flags: ["optional", "comment-source", "single-liner", "non-empty"],
                                },
                            },
                            {
                                StepperDescription: {
                                    flags: ["optional", "comment-source", "single-liner", "non-empty"],
                                },
                            },
                            {
                                BlankLine: {
                                    flags: ["required"],
                                },
                            },
                            {
                                Comment: {
                                    flags: ["required", "text:Separator"],
                                },
                            },
                            {
                                StepperSeparator: {
                                    flags: ["optional", "single-liner"],
                                },
                            },
                        ],
                    },
                },
            ],
        },
    },
];

export default createUiConventionRule({
    description: "Follow the steppers UI component structure and usage conventions.",
}, createComponentRules(structure));
