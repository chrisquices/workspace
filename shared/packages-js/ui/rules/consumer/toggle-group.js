import createComponentRules from '../../../../tooling/eslint/helpers/components/create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        ToggleGroup: {
            flags: ['required'],
            children: [
                {Comment: {flags: ['required']}},
                {ToggleGroupItem: {flags: ['required', 'repeatable', 'comment-source', 'non-empty', 'multi-liner']}},
            ],
        },
    },
];

export default createComponentRules(structure);
