import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {ScrollArea: {flags: ['required', 'non-empty']}},
];

export default createUiRules(structure);
