import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {Skeleton: {flags: ['required', 'single-liner']}},
];

export default createUiRules(structure);
