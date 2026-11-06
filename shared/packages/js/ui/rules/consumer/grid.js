import createComponentRules from '../../../../../tooling/eslint/helpers/element-create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        Grid: {
            flags: ['required'],
            children: [
                {
                    GridItem: {
                        flags: ['required', 'repeatable'],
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

export default createComponentRules(structure);
