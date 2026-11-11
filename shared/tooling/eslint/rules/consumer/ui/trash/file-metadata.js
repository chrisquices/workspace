import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {FileMetadata: {flags: ['required', 'blank-line-after-if-next-sibling']}},
];

export default createUiRules(structure);
