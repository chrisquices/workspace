import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        Marker: {
            flags: ['required', 'blank-line-after-if-next-sibling'],
            children: [
                {MarkerIcon: {flags: ['optional']}},
                {MarkerContent: {flags: ['required', 'comment-source', 'single-liner-attributes', 'non-empty']}},
            ],
        },
    },
];

export default createUiRules(structure);
