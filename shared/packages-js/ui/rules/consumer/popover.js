import createComponentRules from '../../../../tooling/eslint/helpers/components/create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        Popover: {
            flags: ['required'],
            children: [
                {PopoverAnchor: {flags: ['optional', 'non-empty']}},
                {PopoverTrigger: {flags: ['optional', 'comment-source', 'non-empty']}},
                {BlankLine: {flags: ['required']}},
                {PopoverContent: {flags: ['required', 'non-empty']}},
            ],
        },
    },
];

export const headerStructure = [
    {
        PopoverHeader: {
            flags: ['required'],
            children: [
                {PopoverTitle: {flags: ['required', 'single-liner', 'non-empty']}},
                {PopoverDescription: {flags: ['optional', 'single-liner', 'non-empty']}},
                {BlankLine: {flags: ['required']}},
                {PopoverAction: {flags: ['optional', 'non-empty']}},
            ],
        },
    },
];

export default {
    ...createComponentRules(structure),
    ...createComponentRules(headerStructure),
};
