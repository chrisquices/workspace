// @description Follow the captions UI component structure and usage conventions.
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import createComponentRules from "#eslint/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required"],
        },
    },
    {
        Caption: {
            flags: ["required", "comment-source", "single-liner", "non-empty", "blank-line-after-if-next-sibling", "label-required", "label-sr-only-when-dynamic"],
        },
    },
];

export default createUiConventionRule({
    description: "Follow the captions UI component structure and usage conventions.",
}, createComponentRules(structure));
