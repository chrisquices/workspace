// @description Follow the bubbles UI component structure and usage conventions.
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import createComponentRules from "#eslint/create-component-rules.js";

export const structure = [
    {
        Bubble: {
            flags: ["required", "blank-line-after-if-next-sibling"],
            children: [
                {
                    BubbleContent: {
                        flags: ["required", "comment-source", "single-liner-attributes"],
                    },
                },
                {
                    BlankLine: {
                        flags: ["required"],
                    },
                },
                {
                    BubbleReactions: {
                        flags: ["optional"],
                    },
                },
            ],
        },
    },
];

export const groupStructure = [
    {
        Comment: {
            flags: ["required"],
        },
    },
    {
        BubbleGroup: {
            flags: ["required"],
            children: [
                {
                    Bubble: {
                        flags: ["required", "repeatable"],
                    },
                },
            ],
        },
    },
];

export default createUiConventionRule(
    {
        description: "Follow the bubbles UI component structure and usage conventions.",
    },
    createComponentRules(structure),

    // Each Bubble validates its own contents and props, including when grouped.
    createComponentRules(groupStructure, {
        propsScope: "root",
    }),
);
