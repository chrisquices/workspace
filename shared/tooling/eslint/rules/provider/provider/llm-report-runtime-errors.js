export default `## Report runtime errors as notifications

Report runtime errors through the shared reporter rather than storing error payloads in engine state.

**Bad** — retain the error payload and use state notifications to deliver it:

\`\`\`ts
lastError = error;
notify();
\`\`\`

**Good** — report the error without retaining its payload:

\`\`\`ts
reportError('download-failed', \`The download failed.\`, error);
\`\`\`

Persistent conditions such as downloadFailed may still belong in state. Keep error IDs stable across changes, messages clear and suitable for users, and metadata relevant to the underlying failure (null when absent). Existing ESLint rules enforce the shared reporter and ID format.
`;
