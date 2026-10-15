import createComponentRules from '../../../../../tooling/eslint/helpers/element-create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        AlertDialog: {
            flags: ['required', 'top-level', 'last-in-template', 'multi-liner-attributes'],
            attributeOrder: ['open', 'dismissible', 'processing', '@update:open'],
            attributes: {
                dismissible: ['required-if-bound:open', 'bound'],
                processing: ['required-if-bound:open', 'bound'],
                '@update:open': ['required-if-bound:open'],
            },
            children: [
                {
                    AlertDialogContent: {
                        flags: ['required'],
                        children: [
                            {
                                AlertDialogHeader: {
                                    flags: ['required'],
                                    children: [
                                        {AlertDialogIcon: {flags: ['optional']}},
                                        {AlertDialogTitle: {flags: ['required', 'comment-source', 'single-liner']}},
                                        {AlertDialogDescription: {flags: ['required', 'comment-source', 'single-liner']}},
                                    ],
                                },
                            },
                            {BlankLine: {flags: ['required']}},
                            {
                                AlertDialogFooter: {
                                    flags: ['required'],
                                    children: [
                                        {Comment: {flags: ['required']}},
                                        {AlertDialogCancel: {flags: ['required', 'comment-source'], attributes: {'as-child': ['required-if-descendant:Button']}}},
                                        {Comment: {flags: ['required']}},
                                        {AlertDialogAction: {flags: ['required', 'comment-source']}},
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

export default createComponentRules(structure, {
    forbiddenMessage: 'Do not use <{{ element }}>. Control <{{ root }}> with v-model:open or :open and @update:open; keep the opener outside <{{ root }}> and preserve its behavior.',
});
