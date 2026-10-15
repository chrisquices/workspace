import createComponentRules from '../../../../../tooling/eslint/helpers/element-create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        Pagination: {
            flags: ['required'],
            children: [
                {
                    PaginationContent: {
                        flags: ['required', 'unordered'],
                        children: [
                            {PaginationFirst: {flags: ['optional', 'single-liner']}},
                            {PaginationPrevious: {flags: ['optional', 'single-liner']}},
                            {PaginationItem: {flags: ['required', 'repeatable', 'non-empty']}},
                            {PaginationEllipsis: {flags: ['optional', 'repeatable', 'single-liner']}},
                            {PaginationNext: {flags: ['optional', 'single-liner']}},
                            {PaginationLast: {flags: ['optional', 'single-liner']}},
                        ],
                    },
                },
            ],
        },
    },
];

export default createComponentRules(structure);
