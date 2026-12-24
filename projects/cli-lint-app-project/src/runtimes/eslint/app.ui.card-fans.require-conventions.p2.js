// @description Follow the card-fans UI component structure and usage conventions.
import createComponentRules from "#eslint/create-component-rules.js";
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required"],
        },
    },
    {
        CardFan: {
            flags: ["required", "non-empty"],
            attributes: {
                'items': ["required", "bound", "non-empty"],
                'item-key': ["required", "bound", "non-empty"],
            },
        },
    },
];

export default createUiConventionRule(
    {
        description: "Follow the card-fans UI component structure and usage conventions.",
        docsDescription: "Require CardFan content, a preceding comment, valid props, and explicit items and item-key bindings.",
    },
    createComponentRules(structure, {
        propsScope: "root",
    }),
);
