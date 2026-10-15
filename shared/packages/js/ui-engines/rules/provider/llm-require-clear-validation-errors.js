export default `## Explain the expected input in validation errors

After the config field name, clearly describe the input that satisfies the validation check.

**Bad** — the field is named but its requirements are unclear:

\`\`\`ts
if (!Number.isInteger(initialPage) || initialPage < 1) {
    throw new TypeError(\`initialPage is invalid.\`);
}
\`\`\`

**Good** — the message explains both conditions:

\`\`\`ts
if (!Number.isInteger(initialPage) || initialPage < 1) {
    throw new TypeError(\`initialPage must be a positive integer.\`);
}
\`\`\`

Keep messages accurate to the actual checks. ESLint enforces the config-field prefix in individual config guards and the error-message formatting; this review checks clarity and completeness.
`;
