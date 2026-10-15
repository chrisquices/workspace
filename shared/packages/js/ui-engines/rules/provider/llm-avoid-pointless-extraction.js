export default `## Avoid pointless helper extraction

Do not create helpers that make straightforward code harder to read merely to reduce repetition or line count.

**Bad** — a helper adds indirection without useful reuse:

\`\`\`ts
function setValue(key, value) {
    canvas[key] = value;
}
setValue('width', width);
setValue('height', height);
\`\`\`

**Good** — keep simple assignments direct:

\`\`\`ts
canvas.width = width;
canvas.height = height;
\`\`\`

Extract when sharing meaningful logic across separate areas serves a concrete purpose. Adjacent repetitive statements alone are not a DRY defect; judge the value of the abstraction in context.
`;
