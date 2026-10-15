import createComponentRules from '../../../../tooling/eslint/helpers/components/create-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {RangeCalendar: {flags: ['required', 'single-liner']}},
];

export default createComponentRules(structure);
