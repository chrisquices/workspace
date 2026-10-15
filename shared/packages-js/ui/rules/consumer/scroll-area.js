import createComponentRules from '../../../../tooling/eslint/helpers/components/create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {ScrollArea: {flags: ['required', 'non-empty']}},
];

export default createComponentRules(structure);
