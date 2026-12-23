const tokenOptions = {
    includeComments: true,

    filter: function (token) { return (token.type !== "HTMLWhitespace"); },
};

export function getPreviousNonWhitespaceToken(tokenStore, node) {
    return tokenStore.getTokenBefore(node, tokenOptions);
}
