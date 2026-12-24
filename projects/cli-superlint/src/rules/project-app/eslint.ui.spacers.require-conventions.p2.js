// @description Follow the spacers UI component structure and usage conventions.
// Spacer is an empty layout component. Require an explicit side; valid values
// come from its component props. Never guess a missing side during autofix.
import createComponentRules from "#eslint/create-component-rules.js";
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required", "text:Spacer"],
        },
    },
    {
        Spacer: {
            flags: ["required", "self-closing", "single-liner-attributes"],
            attributes: {
                side: ["required", "non-empty"],
            },
            children: [],
        },
    },
];

export default createUiConventionRule(
    {
        description: "Follow the spacers UI component structure and usage conventions.",
        docsDescription: "Require Spacer to have a fixed Spacer comment, an explicit valid side, no child content, and a self-closing tag with single-liner attributes.",
    },
    createComponentRules(structure, {
        propsScope: "root",
    }),
);
