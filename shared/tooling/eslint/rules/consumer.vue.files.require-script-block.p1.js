import { createRequiredVueBlockRule } from '#eslint/rules/consumer/shared/vue-blocks.js';

const rule = createRequiredVueBlockRule('script');

export default {
    ...rule,
    meta: {
        ...rule.meta,
        description: 'Include a top-level <script> block in every consumer Vue file, even when empty.',
        includeInReadme: false,
    },
};
