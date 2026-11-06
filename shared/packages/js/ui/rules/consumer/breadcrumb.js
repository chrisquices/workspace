import createComponentRules from '../../../../../tooling/eslint/helpers/element-create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        Breadcrumb: {
            flags: ['required'],
            children: [
                {
                    BreadcrumbList: {
                        flags: ['required'],
                        children: [
                            {
                                Group: {
                                    flags: ['optional', 'repeatable'],
                                    children: [
                                        {Comment: {flags: ['required']}},
                                        {
                                            BreadcrumbItem: {
                                                flags: ['required', 'multi-liner'],
                                                children: [
                                                    {
                                                        Group: {
                                                            flags: ['required', 'one-of'],
                                                            children: [
                                                                {BreadcrumbLink: {flags: ['required', 'comment-source', 'single-liner']}},
                                                                {BreadcrumbEllipsis: {flags: ['required', 'single-liner']}},
                                                            ],
                                                        },
                                                    },
                                                ],
                                            },
                                        },
                                        {Comment: {flags: ['required', 'text:Separator']}},
                                        {BreadcrumbSeparator: {flags: ['required', 'single-liner']}},
                                    ],
                                },
                            },
                            {
                                template: {
                                    flags: ['optional', 'repeatable'],
                                    children: [
                                        {
                                            Group: {
                                                flags: ['optional', 'repeatable'],
                                                children: [
                                                    {Comment: {flags: ['required']}},
                                                    {
                                                        BreadcrumbItem: {
                                                            flags: ['required', 'multi-liner'],
                                                            children: [
                                                                {
                                                                    Group: {
                                                                        flags: ['required', 'one-of'],
                                                                        children: [
                                                                            {BreadcrumbLink: {flags: ['required', 'comment-source', 'single-liner']}},
                                                                            {BreadcrumbEllipsis: {flags: ['required', 'single-liner']}},
                                                                        ],
                                                                    },
                                                                },
                                                            ],
                                                        },
                                                    },
                                                    {Comment: {flags: ['required', 'text:Separator']}},
                                                    {BreadcrumbSeparator: {flags: ['required', 'single-liner']}},
                                                ],
                                            },
                                        },
                                    ],
                                },
                            },
                            {Comment: {flags: ['required']}},
                            {
                                BreadcrumbItem: {
                                    flags: ['required'],
                                    children: [
                                        {BreadcrumbPage: {flags: ['required', 'comment-source', 'single-liner']}},
                                    ],
                                },
                            },
                        ],
                    },
                },
            ],
        },
    },
];

export default createComponentRules(structure);
