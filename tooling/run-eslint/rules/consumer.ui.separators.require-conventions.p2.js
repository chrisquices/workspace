import { createUiConventionRule } from "#eslint/helpers/combine-ui-rules.js";
import createComponentRules from "#eslint/helpers/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required", "text:Separator"],
        },
    },
    {
        Separator: {
            flags: ["required", "single-liner", "blank-line-after-if-next-sibling"],
        },
    },
];

export default createUiConventionRule({
    description: "Follow the separators UI component structure and usage conventions.",
}, createComponentRules(structure));
