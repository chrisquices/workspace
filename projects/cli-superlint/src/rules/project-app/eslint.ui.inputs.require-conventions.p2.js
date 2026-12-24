// @description Follow the inputs UI component structure and usage conventions.
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import createComponentRules from "#eslint/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required", "title-case", "not-within:FieldContent"],
        },
    },
    {
        Input: {
            flags: ["required", "multi-liner-attributes", "blank-line-after-if-next-sibling"],
            attributes: {
                id: ["required", "non-empty"],
                type: ["required", "non-empty"],
                placeholder: ["title-case"],
            },
        },
    },
];

export default createUiConventionRule({
    description: "Follow the inputs UI component structure and usage conventions.",
}, createComponentRules(structure));
