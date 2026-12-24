// @description Follow the labels UI component structure and usage conventions.
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import createComponentRules from "#eslint/create-component-rules.js";

export const structure = [
    {
        Label: {
            flags: ["required", "single-liner", "non-empty", "blank-line-after-if-next-sibling"],
            attributes: {
                for: ["required"],
            },
        },
    },
];

export default createUiConventionRule({
    description: "Follow the labels UI component structure and usage conventions.",
}, createComponentRules(structure));
