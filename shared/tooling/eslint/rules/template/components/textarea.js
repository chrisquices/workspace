import createComponentRules from '../../../helpers/components/create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {Textarea: {flags: ['required', 'one-liner']}},
];

export default createComponentRules(structure);
