import { createUiConventionRule } from "#eslint/helpers/combine-ui-rules.js";
import createComponentRules from "#eslint/helpers/create-component-rules.js";

export const structure = [
    {
        Link: {
            flags: ["required", "single-liner-attributes", "blank-line-after-if-next-sibling"],
            attributes: {
                href: ["required", "non-empty"],
            },
        },
    },
];

export default createUiConventionRule({
    description: "Follow the links UI component structure and usage conventions.",
}, createComponentRules(structure));
