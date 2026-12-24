// @description Follow the markers UI component structure and usage conventions.
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import createComponentRules from "#eslint/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required"],
        },
    },
    {
        Marker: {
            flags: ["required", "blank-line-after-if-next-sibling"],
            children: [
                {
                    MarkerIcon: {
                        flags: ["optional"],
                    },
                },
                {
                    MarkerContent: {
                        flags: ["required", "comment-source", "single-liner-attributes", "non-empty"],
                    },
                },
            ],
        },
    },
];

export default createUiConventionRule({
    description: "Follow the markers UI component structure and usage conventions.",
}, createComponentRules(structure));
