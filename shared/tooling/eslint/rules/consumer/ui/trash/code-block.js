import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {CodeBlock: {flags: ['required', 'blank-line-after-if-next-sibling']}},
];

export default createUiRules(structure);
