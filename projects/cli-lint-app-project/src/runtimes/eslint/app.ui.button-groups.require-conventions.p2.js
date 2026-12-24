// @description Follow the button-groups UI component structure and usage conventions.
import createComponentRules from "#eslint/create-component-rules.js";
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";

export const structure = [
    {
        BlankLine: {
            flags: ["required"],
        },
    },
    {
        ButtonGroup: {
            flags: ["required", "non-empty", "unordered", "single-liner-attributes", "blank-line-after-if-next-sibling"],
            children: [
                {
                    Button: {
                        flags: ["optional", "repeatable"],
                    },
                },
                {
                    Comment: {
                        flags: ["required"],
                    },
                },
                {
                    ButtonGroupText: {
                        flags: ["optional", "repeatable", "single-liner", "non-empty", "comment-source"],
                    },
                },
                {
                    Comment: {
                        flags: ["required", "text:Separator"],
                    },
                },
                {
                    ButtonGroupSeparator: {
                        flags: ["optional", "repeatable", "single-liner"],
                    },
                },
                {
                    Input: {
                        flags: ["optional", "repeatable"],
                    },
                },
                {
                    Select: {
                        flags: ["optional", "repeatable"],
                    },
                },
                {
                    DropdownMenu: {
                        flags: ["optional", "repeatable"],
                    },
                },
                {
                    ButtonGroup: {
                        flags: ["optional", "repeatable"],
                    },
                },
            ],
        },
    },
];

export default createUiConventionRule(
    {
        description: "Follow the button-groups UI component structure and usage conventions.",
        docsDescription: "Require ButtonGroup family structure, props, comments, spacing, and layout conventions.",
    },
    createComponentRules(structure, {
        propsScope: "family",
    }),
);
