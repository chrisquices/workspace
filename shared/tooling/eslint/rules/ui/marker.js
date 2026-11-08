import createComponentRules from '../../../../../tooling/eslint/helpers/element-create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        Marker: {
            flags: ['required'],
            children: [
                {MarkerIcon: {flags: ['optional']}},
                {MarkerContent: {flags: ['required', 'comment-source', 'single-liner-attributes', 'non-empty']}},
            ],
        },
    },
];

export default createComponentRules(structure);
