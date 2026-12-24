// @description Follow the tabs UI component structure and usage conventions.
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import createComponentRules from "#eslint/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required"],
        },
    },
    {
        Tabs: {
            flags: ["required", "blank-line-between-children", "blank-line-after-if-next-sibling"],
            children: [
                {
                    TabsList: {
                        flags: ["required"],
                        children: [
                            {
                                TabsTrigger: {
                                    flags: ["required", "title-case", "repeatable", "comment-source", "single-liner", "non-empty"],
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
                    Comment: {
                        flags: ["required"],
                    },
                },
                {
                    TabsContent: {
                        flags: ["required", "repeatable", "non-empty"],
                    },
                },
            ],
        },
    },
];

export default createUiConventionRule({
    description: "Follow the tabs UI component structure and usage conventions.",
}, createComponentRules(structure));
