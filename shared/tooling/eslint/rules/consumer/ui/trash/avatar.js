import createComponentRules from '#eslint/helpers/create-component-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        Avatar: {
            flags: ['required'],
            children: [
                {AvatarImage: {flags: ['required', 'comment-source:alt', 'single-liner']}},
                {AvatarFallback: {flags: ['required', 'comment-source', 'multi-liner']}},
            ],
        },
    },
];

export default createComponentRules(structure);
