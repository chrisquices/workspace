import createComponentRules from '../../../helpers/components/create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        Grid: {
            flags: ['required'],
            children: [
                {Comment: {flags: ['required']}},
                {
                    GridItem: {
                        flags: ['required', 'repeatable'],
                        children: [
                            {GridItemContent: {flags: ['required', 'non-empty']}},
                            {GridItemOverlay: {flags: ['optional']}},
                            {GridItemLabel: {flags: ['optional', 'comment-source', 'comment-source:name', 'single-liner']}},
                        ],
                    },
                },
            ],
        },
    },
];

export default createComponentRules(structure);
