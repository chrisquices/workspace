// @description Follow the tooltips UI component structure and usage conventions.
import createComponentRules from "#eslint/create-component-rules.js";
import { createUiConventionRule } from "#eslint/combine-ui-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required", "title-case"],
        },
    },
    {
        Tooltip: {
            flags: ["required", "blank-line-after-if-next-sibling"],
            children: [
                {
                    TooltipTrigger: {
                        flags: ["required", "non-empty"],
                    },
                },
                {
                    BlankLine: {
                        flags: ["required"],
                    },
                },
                {
                    TooltipContent: {
                        flags: ["required", "title-case", "comment-source", "non-empty"],
                    },
                },
            ],
        },
    },
];

export const providerStructure = [
    {
        TooltipProvider: {
            flags: ["required", "non-empty", "once-per-file"],
        },
    },
];

// Both generated check sets share one message catalog in the combined rule.
const oncePerFileMessage = "Use <{{ element }}> only once per file. Multiple providers create separate tooltip contexts. Consolidate them into one provider, ideally in a top-level shell or layout.";

export default createUiConventionRule(
    {
        description: "Follow the tooltips UI component structure and usage conventions.",
        docsDescription: "Require Tooltip structure, props, comments, and spacing conventions, and at most one TooltipProvider per file.",
    },
    createComponentRules(structure, {
        oncePerFileMessage: oncePerFileMessage,
    }),
    createComponentRules(providerStructure, {
        oncePerFileMessage: oncePerFileMessage,
    }),
);
