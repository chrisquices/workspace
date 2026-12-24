// @description Follow the input-otps UI component structure and usage conventions.
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import createComponentRules from "#eslint/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required"],
        },
    },
    {
        InputOTP: {
            flags: ["required", "blank-line-between-children", "blank-line-after-if-next-sibling"],
            children: [
                {
                    InputOTPGroup: {
                        flags: ["required"],
                        children: [
                            {
                                InputOTPSlot: {
                                    flags: ["required", "repeatable", "single-liner"],
                                },
                            },
                        ],
                    },
                },
                {
                    Group: {
                        flags: ["optional", "repeatable"],
                        children: [
                            {
                                Comment: {
                                    flags: ["required", "text:Separator"],
                                },
                            },
                            {
                                InputOTPSeparator: {
                                    flags: ["required", "single-liner"],
                                },
                            },
                            {
                                InputOTPGroup: {
                                    flags: ["required"],
                                    children: [
                                        {
                                            InputOTPSlot: {
                                                flags: ["required", "repeatable", "single-liner"],
                                            },
                                        },
                                    ],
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
    description: "Follow the input-otps UI component structure and usage conventions.",
}, createComponentRules(structure));
