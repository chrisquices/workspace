import createUiRules from '#eslint/helpers/create-ui-rules.js';

// Command and CommandDialog share slotted input/list markup; CommandDialog creates its own Command internally.
export const structure = [
    {Comment: {flags: ['required']}},
    {Command: {flags: ['required', 'non-empty', 'blank-line-after-if-next-sibling']}},
];

export const dialogStructure = [
    {Comment: {flags: ['required']}},
    {CommandDialog: {flags: ['required', 'comment-source:title', 'non-empty']}},
];

export const inputStructure = [
    {CommandInput: {flags: ['required', 'single-liner']}},
];

export const listStructure = [
    {
        CommandList: {
            flags: ['required', 'unordered', 'non-empty'],
            children: [
                {CommandEmpty: {flags: ['optional']}},
                {Comment: {flags: ['required']}},
                {CommandItem: {flags: ['optional', 'repeatable', 'comment-source', 'non-empty']}},
                {Comment: {flags: ['required', 'text:Separator']}},
                {CommandSeparator: {flags: ['optional', 'repeatable', 'single-liner']}},
                {Comment: {flags: ['required']}},
                {
                    CommandGroup: {
                        flags: ['optional', 'repeatable', 'comment-source:heading'],
                        children: [
                            {Comment: {flags: ['required']}},
                            {CommandItem: {flags: ['required', 'repeatable', 'comment-source', 'non-empty']}},
                        ],
                    },
                },
            ],
        },
    },
];

export const shortcutStructure = [
    {CommandShortcut: {flags: ['required', 'single-liner', 'non-empty']}},
];

export default {
    ...createUiRules(structure),
    ...createUiRules(dialogStructure),
    ...createUiRules(inputStructure),
    ...createUiRules(listStructure),
    ...createUiRules(shortcutStructure),
};
