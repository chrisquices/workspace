// @description Follow the message-scrollers UI component structure and usage conventions.
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import createComponentRules from "#eslint/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required"],
        },
    },
    {
        MessageScroller: {
            flags: ["required", "blank-line-after-if-next-sibling"],
            children: [
                {
                    MessageScrollerViewport: {
                        flags: ["required"],
                        children: [
                            {
                                MessageScrollerContent: {
                                    flags: ["required"],
                                    children: [
                                        {
                                            MessageScrollerItem: {
                                                flags: ["required", "repeatable", "non-empty"],
                                            },
                                        },
                                    ],
                                },
                            },
                        ],
                    },
                },
                {
                    BlankLine: {
                        flags: ["required"],
                    },
                },
                {
                    MessageScrollerButton: {
                        flags: ["optional", "repeatable", "single-liner"],
                    },
                },
            ],
        },
    },
];

export const providerStructure = [
    {
        MessageScrollerProvider: {
            flags: ["required", "non-empty"],
        },
    },
];

export default createUiConventionRule(
    {
        description: "Follow the message-scrollers UI component structure and usage conventions.",
    },
    createComponentRules(structure),
    createComponentRules(providerStructure),
);
