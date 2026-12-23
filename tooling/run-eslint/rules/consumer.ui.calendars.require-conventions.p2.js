import { createUiConventionRule } from "#eslint/helpers/combine-ui-rules.js";
import createComponentRules from "#eslint/helpers/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required"],
        },
    },

    // Calendar renders its own header and grid; callers can customize its named slots.
    {
        Calendar: {
            flags: ["required", "blank-line-after-if-next-sibling"],
        },
    },
];

export default createUiConventionRule({
    description: "Follow the calendars UI component structure and usage conventions.",
}, createComponentRules(structure));
