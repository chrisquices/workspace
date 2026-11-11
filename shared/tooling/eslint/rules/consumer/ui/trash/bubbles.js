import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {
        Bubble: {
            flags: ['required', 'blank-line-after-if-next-sibling'],
            children: [
                {BubbleContent: {flags: ['required', 'comment-source', 'single-liner-attributes']}},
                {BlankLine: {flags: ['required']}},
                {BubbleReactions: {flags: ['optional']}},
            ],
        },
    },
];

export const groupStructure = [
    {Comment: {flags: ['required']}},
    {
        BubbleGroup: {
            flags: ['required'],
            children: [
                {Bubble: {flags: ['required', 'repeatable']}},
            ],
        },
    },
];

export default {
    ...createUiRules(structure),

    // Each Bubble validates its own contents and props, including when grouped.
    ...createUiRules(groupStructure, {propsScope: 'root'}),
};
