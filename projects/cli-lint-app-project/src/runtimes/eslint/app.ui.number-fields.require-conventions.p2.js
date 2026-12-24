// @description Follow the number-fields UI component structure and usage conventions.
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import createComponentRules from "#eslint/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required"],
        },
    },
    {
        NumberField: {
            flags: ["required", "multi-liner-attributes", "blank-line-after-if-next-sibling"],
            children: [
                {
                    Label: {
                        flags: ["optional"],
                    },
                },
                {
                    NumberFieldContent: {
                        flags: ["required"],
                        children: [
                            {
                                NumberFieldDecrement: {
                                    flags: ["optional", "single-liner"],
                                },
                            },
                            {
                                NumberFieldInput: {
                                    flags: ["required", "single-liner"],
                                },
                            },
                            {
                                NumberFieldIncrement: {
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
    description: "Follow the number-fields UI component structure and usage conventions.",
}, createComponentRules(structure, {
    propsScope: "family",
}));
