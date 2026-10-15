import createComponentRules from '../../../../tooling/eslint/helpers/components/create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {Tree: {flags: ['required', 'multi-liner']}},
];

export default createComponentRules(structure);
