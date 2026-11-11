import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {Tree: {flags: ['required', 'multi-liner', 'multi-liner-attributes', 'blank-line-after-if-next-sibling']}},
];

export default createUiRules(structure);
