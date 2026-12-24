// @description Follow the music-players UI component structure and usage conventions.
import { createUiConventionRule } from "./combine-ui-rules.js";
import createComponentRules from "./create-component-rules.js";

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
