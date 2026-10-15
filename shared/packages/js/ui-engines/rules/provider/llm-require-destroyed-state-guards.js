export default `## Guard state changes after destruction

Use one authoritative destroyed flag to prevent state mutations and asynchronous continuations from reviving a torn-down engine.

In this example, loadDocument() returns an owned document whose destroy() method releases its resources.

**Bad** — asynchronous work can finish after engine destruction:

\`\`\`ts
const result = await loadDocument();
document = result;
notify();
\`\`\`

**Good** — release the late result instead of adopting it:

\`\`\`ts
const result = await loadDocument();
if (destroyed) {
    await result.destroy();
    return;
}
document = result;
notify();
\`\`\`

Review mutating entry points and continuations after asynchronous boundaries. An entry guard alone does not protect work that resumes after destruction. Return the neutral value required by each method's contract, and release late-created owned resources using their actual cleanup API. Preserve teardown's own cleanup mutations; do not block them with a blanket guard.
`;
