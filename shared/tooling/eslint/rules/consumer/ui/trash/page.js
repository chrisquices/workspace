import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        Page: {
            flags: ['required', 'blank-line-after-if-next-sibling'],
            children: [
                {Comment: {flags: ['required']}},
                {
                    PageSection: {
                        flags: ['required', 'repeatable'],
                        children: [
                            {
                                PageSectionHeading: {
                                    flags: ['optional'],
                                    children: [
                                        {PageSectionHeadingTitle: {flags: ['required', 'comment-source', 'single-liner', 'non-empty']}},
                                        {PageSectionHeadingActions: {flags: ['optional', 'non-empty']}},
                                    ],
                                },
                            },
                            {BlankLine: {flags: ['required']}},
                            {PageSectionContent: {flags: ['required', 'non-empty']}},
                        ],
                    },
                },
            ],
        },
    },
];

export default createUiRules(structure);
