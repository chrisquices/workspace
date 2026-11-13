import createUiRules, {combineUiRules} from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        Grid: {
            flags: ['required', 'blank-line-after-if-next-sibling', 'multi-liner-attributes'],
            children: [
                {
                    GridItem: {
                        flags: ['required', 'repeatable', 'multi-liner-attributes'],
                        children: [
                            {Comment: {flags: ['required']}},
                            {GridItemContent: {flags: ['required', 'non-empty']}},
                            {Comment: {flags: ['required']}},
                            {GridItemOverlay: {flags: ['optional']}},
                            {Comment: {flags: ['required']}},
                            {GridItemLabel: {flags: ['optional', 'comment-source', 'comment-source:name', 'single-liner:unless-child-elements']}},
                            {Comment: {flags: ['required']}},
                            {
                                GridItemAction: {
                                    flags: ['optional', 'blank-line-between-children'],
                                    children: [
                                        {GridItemActionRemove: {flags: ['optional', 'single-liner']}},
                                    ],
                                },
                            },
                        ],
                    },
                },
            ],
        },
    },
];

export default combineUiRules(
    'Require Grid family structure, props, comments, spacing, and layout conventions.',
    createUiRules(structure, {propsScope: 'family'}),
);
