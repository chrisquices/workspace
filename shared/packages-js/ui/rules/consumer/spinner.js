import createComponentRules from '../../../../tooling/eslint/helpers/components/create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {Spinner: {flags: ['required', 'single-liner', 'single-liner-attributes']}},
];

export default createComponentRules(structure);
