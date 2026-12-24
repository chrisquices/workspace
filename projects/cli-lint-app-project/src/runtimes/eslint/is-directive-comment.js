
// Preserve compiler directives, source maps, bundler annotations and license headers.
export function isDirectiveComment(comment) {
    return /^\s*(?:!|[/]\s*<|[@#]|eslint\b|prettier-ignore\b|istanbul\b|c8\b|webpack\w*:|vite-ignore\b)/u.test(comment.value);
}
