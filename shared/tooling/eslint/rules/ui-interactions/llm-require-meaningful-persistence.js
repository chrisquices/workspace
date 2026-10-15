export default `## Persist only meaningful state

Guard persistence writes against empty or invalid snapshots, even when destroy() has not run.

Media example: source and duration checks apply to this saved progress, not every engine. Choose guards appropriate to the actual persisted data; preserve valid values such as position zero.

**Bad** — a final browser event can overwrite useful progress with empty state:

\`\`\`ts
function saveProgress() {
    localStorage.setItem(storageKey, JSON.stringify({
        position: position,
        duration: duration,
    }));
}
\`\`\`

**Good** — reject an unusable media snapshot before writing:

\`\`\`ts
function saveProgress() {
    if (!source || duration <= 0) return;

    localStorage.setItem(storageKey, JSON.stringify({
        position: position,
        duration: duration,
    }));
}
\`\`\`
`;
