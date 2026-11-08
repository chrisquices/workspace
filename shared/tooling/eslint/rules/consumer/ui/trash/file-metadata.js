import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {FileMetadata: {flags: ['required']}},
];

export default createUiRules(structure);
