export default `## Match failure handling to the operation

Use value checks for failure returns and try/catch for thrown failures; route equivalent failures to the same appropriate fallback.

### Failure returned as a value

In this example, findItem() returns null when an item is missing.

**Bad** — catch does not handle a null result:

\`\`\`ts
try {
    return findItem(id);
} catch {
    return fallback();
}
\`\`\`

**Good** — check the failure value:

\`\`\`ts
const item = findItem(id);
if (item === null) return fallback();
return item;
\`\`\`

### Failure thrown as an exception

JSON.parse() throws for malformed JSON. Checking the returned value does not catch that failure.

**Bad** — parsing can throw before the check runs:

\`\`\`ts
const data = JSON.parse(text);
if (data === null) return fallback();
return data;
\`\`\`

**Good** — catch the parsing failure:

\`\`\`ts
try {
    return JSON.parse(text);
} catch {
    return fallback();
}
\`\`\`

Choose handling from the operation's actual contract. Some operations need both checks; successfully parsed JSON may still require separate shape or value validation.
`;
