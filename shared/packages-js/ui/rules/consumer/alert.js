import createComponentRules from '../../../../tooling/eslint/helpers/components/create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        Alert: {
            flags: ['required'],
            children: [
                {AlertTitle: {flags: ['required', 'comment-source', 'single-liner']}},
                {AlertDescription: {flags: ['required', 'comment-source', 'single-liner']}},
            ],
        },
    },
];

export default createComponentRules(structure);
