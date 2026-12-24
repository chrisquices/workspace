// @description Follow the cards UI component structure and usage conventions.
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import createComponentRules from "#eslint/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required"],
        },
    },
    {
        Card: {
            flags: ["required", "multi-liner", "single-liner-attributes", "blank-line-after-if-next-sibling"],
            children: [
                {
                    CardHeader: {
                        flags: ["required", "multi-liner"],
                        children: [
                            {
                                CardTitle: {
                                    flags: ["required", "title-case", "comment-source", "single-liner:unless-child-elements", "non-empty"],
                                },
                            },
                            {
                                CardDescription: {
                                    flags: ["optional", "comment-source", "single-liner", "non-empty"],
                                },
                            },
                            {
                                CardAction: {
                                    flags: ["optional", "non-empty", "multi-liner"],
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
                    CardContent: {
                        flags: ["required", "non-empty"],
                    },
                },
                {
                    BlankLine: {
                        flags: ["required"],
                    },
                },
                {
                    CardFooter: {
                        flags: ["optional", "non-empty"],
                    },
                },
            ],
        },
    },
];

export default createUiConventionRule({
    description: "Follow the cards UI component structure and usage conventions.",
}, createComponentRules(structure));
