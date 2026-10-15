export default `## Group related logic by responsibility

Keep related functions and state together in the same domain region; public/private status should not split related logic.

The comments below abbreviate region boundaries to illustrate placement.

**Bad** — text-related operations are split across unrelated regions:

\`\`\`ts
// Text region
function collectText() {}

// Miscellaneous region
function resetText() {}
\`\`\`

**Good** — keep both operations in their text domain:

\`\`\`ts
// Text region
function collectText() {}
function resetText() {}
\`\`\`

Judge responsibility from behavior and state ownership, not names alone. Regions organize by domain rather than strict call order. Respect genuinely shared helpers and explicit structural rules; do not force unrelated functions together merely because they call one another.
`;
