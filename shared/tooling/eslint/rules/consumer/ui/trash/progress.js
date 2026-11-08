import createComponentRules from '#eslint/helpers/create-component-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {Progress: {flags: ['required', 'single-liner']}},
];

export default createComponentRules(structure);
