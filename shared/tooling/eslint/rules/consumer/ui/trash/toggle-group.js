import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        ToggleGroup: {
            flags: ['required', 'blank-line-after-if-next-sibling'],
            children: [
                {Comment: {flags: ['required']}},
                {ToggleGroupItem: {flags: ['required', 'repeatable', 'comment-source', 'non-empty', 'multi-liner']}},
            ],
        },
    },
];

export default createUiRules(structure);
