import createUiRules, {combineUiRules} from '#eslint/helpers/create-ui-rules.js';

export const structure = [
    {Comment: {flags: ['required']}},
    {
        CardFan: {
            flags: ['required', 'non-empty'],
            attributes: {
                items: ['required', 'bound', 'non-empty'],
                'item-key': ['required', 'bound', 'non-empty'],
            },
        },
    },
];

export default combineUiRules(
    'Require CardFan content, a preceding comment, valid props, and explicit items and item-key bindings.',
    createUiRules(structure, {propsScope: 'root'}),
);
