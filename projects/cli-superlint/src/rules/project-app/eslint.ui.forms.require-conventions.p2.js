// @description Follow the forms UI component structure and usage conventions.
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import createComponentRules from "#eslint/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required", "not-within:DialogContent"],
        },
    },
    {
        Form: {
            flags: ["required", "non-empty", "blank-line-after-if-next-sibling"],
        },
    },
];

export default createUiConventionRule({
    description: "Follow the forms UI component structure and usage conventions.",
}, createComponentRules(structure));
