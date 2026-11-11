import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        Collapsible: {
            flags: ['required', 'single-liner-attributes', 'blank-line-after-if-next-sibling'],
            children: [
                {CollapsibleTrigger: {flags: ['optional', 'comment-source', 'non-empty', 'single-liner-attributes']}},
                {BlankLine: {flags: ['required']}},
                {CollapsibleContent: {flags: ['required', 'non-empty']}},
            ],
        },
    },
];

export default createUiRules(structure);
