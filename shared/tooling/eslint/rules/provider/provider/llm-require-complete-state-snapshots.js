export default `## Expose complete state snapshots

Expose persistent conditions through getState(); callbacks must not be the only way to discover the current state.

In this example, the engine has a persistent loading condition that affects its display.

**Bad** — loading status is only communicated through callbacks:

\`\`\`ts
function getState() {
    return {page: page};
}
\`\`\`

**Good** — the snapshot includes the current loading status:

\`\`\`ts
function getState() {
    return {page: page, loading: loading};
}
\`\`\`

Keep state fields with their relevant domains. onChange signals changes rather than carrying information that callers must retain to reconstruct state. Reserve fire-and-forget callbacks for transient occurrences. Keep useful convenience fields even when derivable; remove only genuinely useless or duplicate fields. Completeness means observable engine state, not exposing internal machinery or every private variable.
`;
