import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        HoverCard: {
            flags: ['required', 'blank-line-after-if-next-sibling'],
            children: [
                {HoverCardTrigger: {flags: ['required', 'comment-source', 'non-empty']}},
                {BlankLine: {flags: ['required']}},
                {HoverCardContent: {flags: ['required', 'non-empty']}},
            ],
        },
    },
];

export default createUiRules(structure);
