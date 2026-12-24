// @description Follow the editables UI component structure and usage conventions.
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import createComponentRules from "#eslint/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required"],
        },
    },
    {
        Editable: {
            flags: ["required", "blank-line-between-children", "blank-line-after-if-next-sibling"],
            children: [
                {
                    EditableArea: {
                        flags: ["required"],
                        children: [
                            {
                                EditablePreview: {
                                    flags: ["required"],
                                },
                            },
                            {
                                EditableInput: {
                                    flags: ["required", "single-liner"],
                                },
                            },
                        ],
                    },
                },
                {
                    EditableEditTrigger: {
                        flags: ["optional", "comment-source"],
                    },
                },
                {
                    EditableSubmitTrigger: {
                        flags: ["optional"],
                    },
                },
                {
                    EditableCancelTrigger: {
                        flags: ["optional"],
                    },
                },
            ],
        },
    },
];

export default createUiConventionRule({
    description: "Follow the editables UI component structure and usage conventions.",
}, createComponentRules(structure));
