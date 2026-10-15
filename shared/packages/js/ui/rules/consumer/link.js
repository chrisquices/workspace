import createComponentRules from '../../../../../tooling/eslint/helpers/element-create-rules.js';

export const structure = [
    {Link: {
        flags: ['required', 'single-liner-attributes'],
        attributes: {
            href: ['required', 'non-empty'],
        },
    }},
];

export default createComponentRules(structure);
