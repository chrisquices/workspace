// @description Follow the resizable-panel-groups UI component structure and usage conventions.
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import createComponentRules from "#eslint/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required"],
        },
    },
    {
        ResizablePanelGroup: {
            flags: ["required", "blank-line-after-if-next-sibling"],
            children: [
                {
                    Comment: {
                        flags: ["required"],
                    },
                },
                {
                    ResizablePanel: {
                        flags: ["required", "non-empty"],
                    },
                },
                {
                    Group: {
                        flags: ["required", "repeatable"],
                        children: [
                            {
                                Comment: {
                                    flags: ["required", "text:Handle"],
                                },
                            },
                            {
                                ResizableHandle: {
                                    flags: ["required", "single-liner"],
                                },
                            },
                            {
                                ResizablePanel: {
                                    flags: ["required", "non-empty"],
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
    description: "Follow the resizable-panel-groups UI component structure and usage conventions.",
}, createComponentRules(structure));
