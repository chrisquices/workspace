// @description Follow the range-calendars UI component structure and usage conventions.
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import createComponentRules from "#eslint/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required", "not-within:PopoverContent"],
        },
    },
    {
        RangeCalendar: {
            flags: ["required", "single-liner", "blank-line-after-if-next-sibling"],
        },
    },
];

export default createUiConventionRule({
    description: "Follow the range-calendars UI component structure and usage conventions.",
}, createComponentRules(structure));
