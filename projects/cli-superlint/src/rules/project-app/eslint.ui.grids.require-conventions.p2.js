// @description Follow the grids UI component structure and usage conventions.
import createComponentRules from "#eslint/create-component-rules.js";
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required"],
        },
    },
    {
        Grid: {
            flags: ["required", "blank-line-after-if-next-sibling", "single-liner-attributes"],
            children: [
                {
                    GridItem: {
                        flags: ["required", "repeatable", "single-liner-attributes"],
                        children: [
                            {
                                Comment: {
                                    flags: ["required"],
                                },
                            },
                            {
                                GridItemContent: {
                                    flags: ["required", "non-empty"],
                                },
                            },
                            {
                                Comment: {
                                    flags: ["required"],
                                },
                            },
                            {
                                GridItemOverlay: {
                                    flags: ["optional"],
                                },
                            },
                            {
                                Comment: {
                                    flags: ["required"],
                                },
                            },
                            {
                                GridItemLabel: {
                                    flags: ["optional", "comment-source", "comment-source:name", "single-liner:unless-child-elements"],
                                },
                            },
                            {
                                Comment: {
                                    flags: ["required"],
                                },
                            },
                            {
                                GridItemAction: {
                                    flags: ["optional", "blank-line-between-children"],
                                    children: [
                                        {
                                            GridItemActionRemove: {
                                                flags: ["optional", "single-liner"],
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

export default createUiConventionRule(
    {
        description: "Follow the grids UI component structure and usage conventions.",
        docsDescription: "Require Grid family structure, props, comments, spacing, and layout conventions.",
    },
    createComponentRules(structure, {
        propsScope: "family",
    }),
);
