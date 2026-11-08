import { codeRegionMessages, createCodeRegionVisitor } from '#eslint/rules/shared/code-regions.js';

export default {
    meta: {
        type: 'layout',
        docs: { description: 'Require standalone lowercase endregion comments without titles or dash padding.' },
        schema: [],
        messages: {
            ...codeRegionMessages,
            format: 'Close the region with a standalone {{example}} comment. Use lowercase endregion with the correct comment delimiters and no title or dash padding.',
        },
    },

    create(context) {
        return createCodeRegionVisitor(context, function (regions) {
            for (const region of regions) {
                const example = `${region.opening} endregion${region.ending}`;

                if (!region.isOpening && (!region.standalone || region.raw !== example)) {
                    context.report({ loc: region.comment.loc, messageId: 'format', data: { example: example } });
                }
            }
        });
    },
};
