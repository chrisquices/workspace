import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        MessageScroller: {
            flags: ['required', 'blank-line-after-if-next-sibling'],
            children: [
                {
                    MessageScrollerViewport: {
                        flags: ['required'],
                        children: [
                            {
                                MessageScrollerContent: {
                                    flags: ['required'],
                                    children: [
                                        {MessageScrollerItem: {flags: ['required', 'repeatable', 'non-empty']}},
                                    ],
                                },
                            },
                        ],
                    },
                },
                {BlankLine: {flags: ['required']}},
                {MessageScrollerButton: {flags: ['optional', 'repeatable', 'single-liner']}},
            ],
        },
    },
];

export const providerStructure = [
    {MessageScrollerProvider: {flags: ['required', 'non-empty']}},
];

export default {
    ...createUiRules(structure),
    ...createUiRules(providerStructure),
};
