export default `## Keep matching audio and video behavior synchronized

Apply shared behavior changes to corresponding audio and video paths unless an engine-specific difference justifies divergence.

**Bad** — equivalent paths differ unintentionally:

\`\`\`ts
// Audio
if (destroyed) return;
notify();

// Video — the equivalent path is missing the guard.
notify();
\`\`\`

**Good** — both equivalent paths include the same protection:

\`\`\`ts
// Audio
if (destroyed) return;
notify();

// Video
if (destroyed) return;
notify();
\`\`\`

When changing one engine, inspect the corresponding region in the other when it exists. Compare responsibilities and behavior, not just text. Preserve legitimate audio/video differences and explain why a shared-looking change does not apply; do not create a missing engine merely to satisfy parity.
`;
