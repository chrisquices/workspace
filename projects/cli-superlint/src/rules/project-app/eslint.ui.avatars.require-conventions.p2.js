// @description Follow the avatars UI component structure and usage conventions.
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";
import createComponentRules from "#eslint/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required"],
        },
    },
    {
        Avatar: {
            flags: ["required", "blank-line-after-if-next-sibling"],
            children: [
                {
                    AvatarImage: {
                        flags: ["required", "comment-source:alt", "single-liner"],
                    },
                },
                {
                    AvatarFallback: {
                        flags: ["required", "comment-source", "multi-liner"],
                    },
                },
            ],
        },
    },
];

export default createUiConventionRule({
    description: "Follow the avatars UI component structure and usage conventions.",
}, createComponentRules(structure));
