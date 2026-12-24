// @description Follow the dot-loaders UI component structure and usage conventions.
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import createComponentRules from "#eslint/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required"],
        },
    },
    {
        DotLoader: {
            flags: ["required", "single-liner", "single-liner-attributes", "blank-line-after-if-next-sibling"],
        },
    },
];

export default createUiConventionRule({
    description: "Follow the dot-loaders UI component structure and usage conventions.",
}, createComponentRules(structure));
