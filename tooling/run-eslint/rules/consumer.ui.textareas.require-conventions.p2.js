import { createUiConventionRule } from "#eslint/helpers/combine-ui-rules.js";
import createComponentRules from "#eslint/helpers/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required", "title-case"],
        },
    },
    {
        Textarea: {
            flags: ["required", "single-liner", "blank-line-after-if-next-sibling"],
            attributes: {
                placeholder: ["title-case"],
            },
        },
    },
];

export default createUiConventionRule({
    description: "Follow the textareas UI component structure and usage conventions.",
}, createComponentRules(structure));
