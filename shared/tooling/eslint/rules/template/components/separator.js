import createComponentRules from '../../../helpers/components/create-rules.js';

export const structure = [
    {Comment: {flags: ['required', 'text:Separator']}},
    {Separator: {flags: ['required', 'one-liner']}},
];

export default createComponentRules(structure);
