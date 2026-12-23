import { createUiConventionRule } from "#eslint/helpers/combine-ui-rules.js";
import createComponentRules from "#eslint/helpers/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required", "not-within:ContextMenuLabel"],
        },
    },
    {
        TruncateMiddle: {
            flags: ["required", "comment-source", "single-liner", "non-empty", "blank-line-after-if-next-sibling"],
        },
    },
];

export default createUiConventionRule({
    description: "Follow the TruncateMiddle UI component structure and usage conventions.",
}, createComponentRules(structure));
