// @description Follow the emptys UI component structure and usage conventions.
import createComponentRules from "#eslint/create-component-rules.js";
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import { isProjectActionComponent } from "#eslint/get-imported-vue-component-roots.js";
import { matchesVueComponentName } from "#eslint/matches-vue-component-name.js";

export const structure = [
    {
        Comment: {
            flags: ["required"],
        },
    },
    {
        Empty: {
            flags: ["required", "blank-line-after-if-next-sibling"],
            children: [
                {
                    EmptyHeader: {
                        flags: ["required"],
                        children: [
                            {
                                EmptyMedia: {
                                    flags: ["optional", "multi-liner"],
                                },
                            },
                            {
                                EmptyTitle: {
                                    flags: ["required", "title-case", "comment-source", "single-liner"],
                                },
                            },
                            {
                                EmptyDescription: {
                                    flags: ["optional", "comment-source", "single-liner"],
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
                    EmptyContent: {
                        flags: ["optional"],
                        children: [
                            {
                                Button: {
                                    flags: ["required", "repeatable"],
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
        description: "Follow the emptys UI component structure and usage conventions.",
        docsDescription: "Require Empty structure, family props, comments, spacing, and layout conventions.",
    },
    createComponentRules(structure, {
        propsScope: "family",

        matchChild(context, parent, child, name) {
            return name === "Button" && child.parent === parent && matchesVueComponentName(parent, "EmptyContent")
                && isProjectActionComponent(context, child);
        },
    }),
);
