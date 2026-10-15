import createComponentRules from '../../../../tooling/eslint/helpers/components/create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        Editable: {
            flags: ['required', 'blank-line-between-children'],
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

export default createComponentRules(structure);
