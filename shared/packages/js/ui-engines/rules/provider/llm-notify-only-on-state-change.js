export default `## Notify only when state changes

Suppress notifications when the observable state matches the last emitted snapshot; the comparison may live centrally in the engine's notify() function.

**Bad** — repeated calls emit unchanged state:

\`\`\`ts
function notify() {
    if (destroyed) return;
    emit(getState());
}
\`\`\`

**Good** — compare snapshots before notifying:

\`\`\`ts
function notify() {
    if (destroyed) return;

    const state = getState();
    if (statesEqual(lastEmittedState, state)) return;

    lastEmittedState = state;
    emit(state);
}
\`\`\`

statesEqual() represents a comparison appropriate to the engine's state shape; compare meaningful values, not just snapshot identity or notification counters. Keep the saved snapshot protected from later mutation, and record it before invoking subscribers to handle reentrant notifications. Define initial notification behavior explicitly. The shared core notifier currently tracks revisions rather than comparing state values, so using it alone does not establish deduplication.
`;
