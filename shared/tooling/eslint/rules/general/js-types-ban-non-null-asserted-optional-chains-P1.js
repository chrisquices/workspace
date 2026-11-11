// T009: js types ban non null asserted optional chains.
// Adapted from no-non-null-asserted-optional-chain.js; implementation lives in this file.
// Source and exceptions: approved.md. Upstream MIT notices: ../../UPSTREAM-LICENSES.md.
// Fixed approved policy: [].

export default {
    meta: {
        type: 'problem',
        docs: { description: "Ban non-null assertions on optional chain results." },
        schema: [],
        messages: {
            "noNonNullOptionalChain": 'Optional chain expressions can return undefined by design - using a non-null assertion is unsafe and wrong.' + " Correct this violation while preserving comments, binding scope, and behavior.",
            "suggestRemovingNonNull": 'You should remove the non-null assertion.' + " Correct this violation while preserving comments, binding scope, and behavior."
        },
    },
    create(context) {

        return {
            // non-nulling a wrapped chain will scrub all nulls introduced by the chain
            // (x?.y)!
            // (x?.())!
            'TSNonNullExpression > ChainExpression'(node) {
                context.report({
                    node,
                    messageId: 'noNonNullOptionalChain'
                });
            },
            // non-nulling at the end of a chain will scrub all nulls introduced by the chain
            // x?.y!
            // x?.()!
            'ChainExpression > TSNonNullExpression'(node) {
                context.report({
                    node,
                    messageId: 'noNonNullOptionalChain'
                });
            },
        };
    },
};
