import { createUiConventionRule } from "#eslint/helpers/combine-ui-rules.js";
import createComponentRules from "#eslint/helpers/create-component-rules.js";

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
