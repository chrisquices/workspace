import { createUiConventionRule } from "#eslint/helpers/combine-ui-rules.js";
import createComponentRules from "#eslint/helpers/create-component-rules.js";

export const structure = [
    {
        Comment: {
            flags: ["required"],
        },
    },
    {
        MusicPlayer: {
            flags: ["required", "multi-liner-attributes", "blank-line-after-if-next-sibling"],
        },
    },
];

export default createUiConventionRule({
    description: "Follow the music-players UI component structure and usage conventions.",
}, createComponentRules(structure));
