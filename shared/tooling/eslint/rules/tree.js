import createComponentRules from '../../../../../tooling/eslint/helpers/element-create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {Tree: {flags: ['required', 'multi-liner', 'multi-liner-attributes']}},
];

export default createComponentRules(structure);
