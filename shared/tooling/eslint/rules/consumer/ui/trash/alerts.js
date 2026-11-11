import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        Alert: {
            flags: ['required', 'blank-line-after-if-next-sibling'],
            children: [
                {AlertTitle: {flags: ['required', 'comment-source', 'single-liner']}},
                {AlertDescription: {flags: ['required', 'comment-source', 'single-liner']}},
            ],
        },
    },
];

export default createUiRules(structure);
