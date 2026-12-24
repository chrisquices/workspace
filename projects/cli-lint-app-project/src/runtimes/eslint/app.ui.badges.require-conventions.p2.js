// @description Follow the badges UI component structure and usage conventions.
import { createUiConventionRule } from "./combine-ui-rules.js";
import createComponentRules from "./create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required"],
        },
    },
    {
        Badge: {
            flags: ["required", "comment-source", "multi-liner", "blank-line-after-if-next-sibling"],
        },
    },
];

export default createUiConventionRule({
    description: "Follow the badges UI component structure and usage conventions.",
}, createComponentRules(structure));
