import { createUiConventionRule } from "#eslint/helpers/combine-ui-rules.js";
import createComponentRules from "#eslint/helpers/create-component-rules.js";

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
