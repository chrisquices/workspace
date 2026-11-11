import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {TruncateMiddle: {flags: ['required', 'comment-source', 'single-liner', 'non-empty', 'blank-line-after-if-next-sibling']}},
];

export default createUiRules(structure);
