// @description Follow the native-selects UI component structure and usage conventions.
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import createComponentRules from "#eslint/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required"],
        },
    },
    {
        NativeSelect: {
            flags: ["required", "unordered", "non-empty", "blank-line-after-if-next-sibling"],
            children: [
                {
                    NativeSelectOption: {
                        flags: ["optional", "repeatable", "single-liner"],
                    },
                },
                {
                    NativeSelectOptGroup: {
                        flags: ["optional", "repeatable"],
                        children: [
                            {
                                NativeSelectOption: {
                                    flags: ["required", "repeatable", "single-liner"],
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
    description: "Follow the native-selects UI component structure and usage conventions.",
}, createComponentRules(structure));
