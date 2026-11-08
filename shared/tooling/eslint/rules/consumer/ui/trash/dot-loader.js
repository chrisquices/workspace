import createComponentRules from '#eslint/helpers/create-component-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {DotLoader: {flags: ['required', 'single-liner', 'single-liner-attributes']}},
];

export default createComponentRules(structure);
