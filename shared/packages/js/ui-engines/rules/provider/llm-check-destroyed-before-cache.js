export default `## Check destruction before returning cached resources

Check destruction before returning a cached resource that is no longer valid after teardown.

In this example, destroy() revokes the cached download URL. hostWindow is the host document's defaultView.

**Bad** — return the revoked URL before checking destruction:

\`\`\`ts
function createDownload() {
    if (downloadUrl) return downloadUrl;
    if (destroyed) return null;

    downloadUrl = hostWindow.URL.createObjectURL(blob);
    return downloadUrl;
}
\`\`\`

**Good** — refuse access after destruction:

\`\`\`ts
function createDownload() {
    if (destroyed) return null;
    if (downloadUrl) return downloadUrl;

    downloadUrl = hostWindow.URL.createObjectURL(blob);
    return downloadUrl;
}
\`\`\`

Choose the neutral return value required by the method's contract. Apply this ordering to resources invalidated by teardown; do not assume every cached immutable value becomes invalid after destruction.
`;
