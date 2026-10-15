import createComponentRules from '../../../../tooling/eslint/helpers/components/create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {FileMetadata: {flags: ['required']}},
];

export default createComponentRules(structure);
