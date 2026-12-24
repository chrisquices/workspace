// @description Follow the navigation-menus UI component structure and usage conventions.
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import createComponentRules from "#eslint/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required"],
        },
    },
    {
        NavigationMenu: {
            flags: ["required", "blank-line-after-if-next-sibling"],
            children: [
                {
                    NavigationMenuList: {
                        flags: ["required"],
                        children: [
                            {
                                NavigationMenuItem: {
                                    flags: ["required", "repeatable", "non-empty"],
                                },
                            },
                            {
                                NavigationMenuIndicator: {
                                    flags: ["optional", "single-liner"],
                                },
                            },
                        ],
                    },
                },
                {
                    NavigationMenuViewport: {
                        flags: ["optional", "single-liner"],
                    },
                },
            ],
        },
    },
];

export const itemStructure = [
    {
        NavigationMenuItem: {
            flags: ["required", "non-empty"],
            children: [
                {
                    NavigationMenuTrigger: {
                        flags: ["optional", "comment-source", "non-empty"],
                    },
                },
                {
                    NavigationMenuLink: {
                        flags: ["optional", "comment-source", "non-empty"],
                    },
                },
                {
                    NavigationMenuContent: {
                        flags: ["optional", "non-empty"],
                    },
                },
            ],
        },
    },
];

export default createUiConventionRule(
    {
        description: "Follow the navigation-menus UI component structure and usage conventions.",
    },
    createComponentRules(structure),
    createComponentRules(itemStructure),
);
