// @description Follow the tags-inputs UI component structure and usage conventions.
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import createComponentRules from "#eslint/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required"],
        },
    },
    {
        TagsInput: {
            flags: ["required", "blank-line-between-children", "blank-line-after-if-next-sibling"],
            children: [
                {
                    TagsInputItem: {
                        flags: ["optional", "repeatable", "multi-liner"],
                        children: [
                            {
                                TagsInputItemText: {
                                    flags: ["required", "single-liner"],
                                },
                            },
                            {
                                TagsInputItemDelete: {
                                    flags: ["optional", "single-liner"],
                                },
                            },
                        ],
                    },
                },
                {
                    TagsInputInput: {
                        flags: ["required", "single-liner"],
                    },
                },
            ],
        },
    },
];

export default createUiConventionRule({
    description: "Follow the tags-inputs UI component structure and usage conventions.",
}, createComponentRules(structure));
