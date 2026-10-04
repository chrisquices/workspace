import createComponentRules from '../../../helpers/components/create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {Spinner: {flags: ['required', 'single-liner']}},
];

export default createComponentRules(structure);
