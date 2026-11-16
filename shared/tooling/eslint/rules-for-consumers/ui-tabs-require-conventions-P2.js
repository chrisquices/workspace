import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        Tabs: {
            flags: ['required', 'blank-line-between-children', 'blank-line-after-if-next-sibling'],
            children: [
                {
                    TabsList: {
                        flags: ['required'],
                        children: [
                            {TabsTrigger: {flags: ['required', 'repeatable', 'comment-source', 'single-liner', 'non-empty']}},
                        ],
                    },
                },
                {BlankLine: {flags: ['required']}},
                {Comment: {flags: ['required']}},
                {TabsContent: {flags: ['required', 'repeatable', 'non-empty']}},
            ],
        },
    },
];

export default createUiRules(structure);
