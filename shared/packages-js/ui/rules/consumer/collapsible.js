import createComponentRules from '../../../../tooling/eslint/helpers/components/create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        Collapsible: {
            flags: ['required', 'single-liner-attributes'],
            children: [
                {CollapsibleTrigger: {flags: ['optional', 'comment-source', 'non-empty', 'single-liner-attributes']}},
                {BlankLine: {flags: ['required']}},
                {CollapsibleContent: {flags: ['required', 'non-empty']}},
            ],
        },
    },
];

export default createComponentRules(structure);
