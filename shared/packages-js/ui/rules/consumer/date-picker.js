import createComponentRules from '../../../../tooling/eslint/helpers/components/create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {DatePicker: {flags: ['required', 'self-closing', 'multi-liner-attributes']}},
];

export default createComponentRules(structure);
