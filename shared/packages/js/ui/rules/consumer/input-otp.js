import createComponentRules from '../../../../../tooling/eslint/helpers/element-create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        InputOTP: {
            flags: ['required', 'blank-line-between-children'],
            children: [
                {
                    InputOTPGroup: {
                        flags: ['required'],
                        children: [
                            {InputOTPSlot: {flags: ['required', 'repeatable', 'single-liner']}},
                        ],
                    },
                },
                {
                    Group: {
                        flags: ['optional', 'repeatable'],
                        children: [
                            {Comment: {flags: ['required', 'text:Separator']}},
                            {InputOTPSeparator: {flags: ['required', 'single-liner']}},
                            {
                                InputOTPGroup: {
                                    flags: ['required'],
                                    children: [
                                        {InputOTPSlot: {flags: ['required', 'repeatable', 'single-liner']}},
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
