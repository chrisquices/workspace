import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        Attachment: {
            flags: ['required', 'blank-line-after-if-next-sibling'],
            children: [
                {AttachmentTrigger: {flags: ['optional']}},
                {AttachmentMedia: {flags: ['optional']}},
                {BlankLine: {flags: ['required']}},
                {
                    AttachmentContent: {
                        flags: ['required'],
                        children: [
                            {AttachmentTitle: {flags: ['required', 'comment-source', 'single-liner']}},
                            {AttachmentDescription: {flags: ['optional', 'comment-source', 'single-liner']}},
                        ],
                    },
                },
                {BlankLine: {flags: ['required']}},
                {
                    AttachmentActions: {
                        flags: ['optional'],
                        children: [
                            {Comment: {flags: ['required']}},
                            {AttachmentAction: {flags: ['required', 'repeatable', 'comment-source']}},
                        ],
                    },
                },
            ],
        },
    },
];

export const groupStructure = [
    {
        AttachmentGroup: {
            flags: ['required'],
            children: [
                {Attachment: {flags: ['required', 'repeatable']}},
            ],
        },
    },
];

// The group checks membership; each Attachment's own rules check its props and contents.
const groupRules = createUiRules(groupStructure);

export default {
    ...createUiRules(structure),
    'require-attachmentgroup-structure': groupRules['require-attachmentgroup-structure'],
};
