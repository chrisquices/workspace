// @description Follow the aspect-ratios UI component structure and usage conventions.
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import createComponentRules from "#eslint/create-component-rules.js";

export const structure = [
    {
        AspectRatio: {
            flags: ["required", "blank-line-after-if-next-sibling"],
        },
    },
];

export default createUiConventionRule({
    description: "Follow the aspect-ratios UI component structure and usage conventions.",
}, createComponentRules(structure));
