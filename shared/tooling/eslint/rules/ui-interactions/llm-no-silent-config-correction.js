export default `## Reject malformed configuration without silent correction

Require the documented input shape and types; reject malformed values instead of silently coercing or normalizing them.

In this example, page must be supplied as a number.

**Bad** — silently accept a string by converting it:

\`\`\`ts
const page = Number(config.page);
\`\`\`

**Good** — validate the supplied value:

\`\`\`ts
const {page: page} = config;

if (typeof page !== 'number') {
    throw new TypeError(\`page must be a number.\`);
}
\`\`\`

Keep documented defaults and conversions. Do not automatically repair valid-but-conflicting settings; follow the documented contract. These examples illustrate type handling, not every validation a page number may require.
`;
