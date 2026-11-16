import createUiRules from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        Editable: {
            flags: ['required', 'blank-line-between-children', 'blank-line-after-if-next-sibling'],
            children: [
                {
                    EditableArea: {
                        flags: ['required'],
                        children: [
                            {EditablePreview: {flags: ['required']}},
                            {EditableInput: {flags: ['required', 'single-liner']}},
                        ],
                    },
                },
                {EditableEditTrigger: {flags: ['optional', 'comment-source']}},
                {EditableSubmitTrigger: {flags: ['optional']}},
                {EditableCancelTrigger: {flags: ['optional']}},
            ],
        },
    },
];

export default createUiRules(structure);
