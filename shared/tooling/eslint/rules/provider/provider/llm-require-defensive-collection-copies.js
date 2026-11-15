export default `## Return defensive copies of owned collections

Prevent callers from mutating engine-owned collections through returned values, including mutable nested references.

In this example, items is an engine-owned array of primitive values.

**Bad** — expose the internal array:

\`\`\`ts
function getItems() {
    return items;
}
\`\`\`

**Good** — return an independent array:

\`\`\`ts
function getItems() {
    return [...items];
}
\`\`\`

A shallow copy does not isolate mutable objects inside a collection. Review nested references and copy owned mutable data to the depth required by the contract. Do not blindly clone browser objects, resources, or intentionally shared handles; distinguish owned state from references whose identity is part of the API.
`;
