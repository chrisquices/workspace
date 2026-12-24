// @description Follow the spinners UI component structure and usage conventions.
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import createComponentRules from "#eslint/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required"],
        },
    },
    {
        Spinner: {
            flags: ["required", "single-liner", "single-liner-attributes"],
        },
    },
];

export default createUiConventionRule({
    description: "Follow the spinners UI component structure and usage conventions.",
}, createComponentRules(structure));
