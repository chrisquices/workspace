import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        Message: {
            flags: ['required', 'blank-line-after-if-next-sibling'],
            children: [
                {MessageAvatar: {flags: ['optional']}},
                {
                    MessageContent: {
                        flags: ['required'],
                        children: [
                            {MessageHeader: {flags: ['optional', 'comment-source', 'single-liner']}},
                            {Bubble: {flags: ['optional', 'repeatable']}},
                            {BubbleGroup: {flags: ['optional']}},
                            {MessageFooter: {flags: ['optional', 'single-liner']}},
                        ],
                    },
                },
            ],
        },
    },
];

export const groupStructure = [
    {
        MessageGroup: {
            flags: ['required'],
            children: [
                {Message: {flags: ['required', 'repeatable']}},
            ],
        },
    },
];

export default {
    ...createUiRules(structure, {propsScope: 'family'}),
    ...createUiRules(groupStructure, {propsScope: 'root'}),
};
