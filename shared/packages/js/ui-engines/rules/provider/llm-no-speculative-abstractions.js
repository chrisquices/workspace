export default `## Avoid speculative abstractions

Build abstractions for concrete current needs, not hypothetical future features.

In this example, PDF loading is the only supported operation and no runtime dispatch is needed.

**Bad** — introduce a registry solely for possible future formats:

\`\`\`ts
const handlers = new Map([['pdf', loadPdf]]);
handlers.get('pdf')(source);
\`\`\`

**Good** — call the supported operation directly:

\`\`\`ts
loadPdf(source);
\`\`\`

Refactor, extract, or split code when a concrete requirement justifies it. Respect user-directed reorganization; when uncertain, present the option rather than reshaping the library speculatively. Registries and other abstractions are appropriate when the current requirements actually need them.
`;
