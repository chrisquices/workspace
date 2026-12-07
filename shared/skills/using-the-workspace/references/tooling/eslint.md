# ESLint

Shared tooling lives in `shared/tooling/eslint`. Package-specific rules live in `shared/packages/js/ui/rules/consumer`, `shared/packages/js/ui-engines/rules/provider`, and `shared/packages/js/inertia-helper/rules/consumer`; general helpers remain in shared tooling, while UI Engines and Inertia Helper rule helpers live in their package’s `rules/shared/` directory. Dependencies and quality commands belong to the consuming project; the config resolves dependencies from that project's working directory.

The shared configuration targets Vue/TypeScript and does not require Laravel. Its current ignores include Laravel paths; consuming projects such as browser extensions must account for their own generated output and source layout. Keep extension-specific build configuration and type declarations in the consuming project.

## Naming

Use kebab-case rule IDs with `require-` for requirements and `no-` for prohibitions. Use `multi-line`, not `multiline`.

Examples:

- `require-blank-line-above-comments`
- `no-aria-attributes`
- `require-valid-button-props`
- `require-button-structure`

Standalone filenames match their rule IDs. Component-family files use the family name, such as `button.js`, and export separate rule IDs.

Component relationships belong to `require-<family>-structure`.

Severity (`warn`/`error`) and autofix support are separate decisions.

## Structure

Paths below are relative to `shared/tooling/eslint`.

| Path | Purpose |
| --- | --- |
| `eslint.config.js` | Consumer configuration for applications. Keep rule implementations out of it. |
| `packages.config.js` | Provider configuration selected by package lint scripts using `--config`, with `shared/packages/js` as the working directory. |
| `helpers/` | Reusable logic shared by rule implementations. |
| `rules/js/` | General rules that apply across source files. |
| `rules/vue/` | Vue script and template rules. |
| `../../packages/js/inertia-helper/rules/consumer/` | Inertia Helper consumer rules, automatically loaded by filename. |
| `rules/html/` | HTML element and attribute rules; implementations currently use the Vue parser. |
| `../../packages/js/ui/rules/consumer/<family>.js` | A component family's structure and independent consumer rules in one file. |
| `../../packages/js/ui-engines/rules/provider/` | Rules for the library implementation, loaded by `packages.config.js`. |

Consumer rules enforce application usage; provider rules enforce library implementation. Package rule helpers stay in `rules/shared/`.

### UI engine configuration standard

The [shared UI engine documentation](../../../../packages/README.md#ui-engines) defines the Canvas-based configuration requirements for every engine. ESLint coverage is not a substitute for those requirements. Generated `MORE_RULES.md` files supplement the shared requirements; they are not a complete configuration specification.

The native paragraph and preformatted element rule maps are loaded from `rules/html/require-element-p-structure.js` and `rules/html/require-element-pre-structure.js`.

### Component families

Each `../../packages/js/ui/rules/consumer/<family>.js` contains the family's structure definition and separately named rules. Required children, allowed children, nesting, and child order belong to the structure rule. Keep spacing checks separate; shared helpers implement the checks and fixes.

Component prop checks use `shared/packages/js/ui/tsconfig.json` by default. Set `settings.workspace.componentTsconfig` to override that path.

## Before creating a rule

Discuss new rules with the user before implementing them. Present each proposal in exactly this format, replacing the example content with the proposed rule:

```markdown
**`no-native-button.js`**

- **Folder:** `shared/packages/js/ui/rules/consumer/`
- **Behavior:** Flag every native `<button>` in Vue templates. Require the UI kit’s `<Button>`.
- **Report-only:** Replacing it requires choosing appropriate component props and imports.

Violation message:

> Replace native `<button>` with the UI kit’s `<Button>`. Preserve its behavior, import Button if needed, and specify type, variant, and size.
```

Render the proposal as Markdown, without the surrounding code fence. Keep the labels and order; replace **Report-only:** with **Autofix:** when applicable, explaining what is safely fixed. Include recommendations, relevant exceptions, tradeoffs, helper reuse, and rule interactions within these bullets when useful. Keep it concise.

Implement after approval. Honor approval already given for the agreed behavior; do not ask for it again.

## Adding a rule

1. Keep rules atomic. Component-family rules share `../../packages/js/ui/rules/consumer/<family>.js`; otherwise create one file per rule in the applicable general, script, Inertia Helper, or template directory. Keep attribute existence, order, and layout separate; shared helpers belong in `helpers/`.
2. Reuse the corresponding helper. Component-specific files supply targets and conditions; shared behavior belongs in the helper. Component layout checks use `helpers/element-layout.js`.
3. The configs automatically load top-level `.js` files from their rule folders, skipping subfolders and `llm-` files. Do not add manual imports or registrations. Standalone rules use their filename stem; component-family files export rule maps. General JS and Inertia Helper rules retain their general scope; Vue, HTML, and UI consumer rules apply to Vue files. UI Engines provider rules apply only to engine implementations, while shared engine helpers receive general JS rules. Keep deliberate options, aliases, disabled rules, and file scopes in the configs.
4. Write an actionable violation message: identify what failed, the expected result, and how to repair it. Include actual/expected values when useful; descriptions alone are not enough.

## Rule boundaries and fixes

- Specify targets explicitly: `<Input>` and native `<input>` are separate targets. State whether static attributes, bindings (`:open`), or events (`@update:open`) satisfy the rule.
- Attribute presence does not imply a nonempty value. Add value validation only when required. Component rules should not absorb unrelated label/field responsibilities.
- Autofix only when the correction is unambiguous. Preserve values, expressions, rendered whitespace, and binding precedence. Otherwise report the repair needed.
- Use narrow source edits. Repeated fixes must produce no further changes, and overlapping rules must agree. For example, generic single-liner formatting must not undo a component's attribute layout.
- Do not invent labels, IDs, imports, or move component trees to satisfy structural rules; report those violations.

## Checking shared tooling

From `shared/`, run `npm run quality:check --workspace=workspace-eslint` or `npm run quality:fix --workspace=workspace-eslint`. The tooling workspace uses `quality.config.js` for ESLint's recommended JavaScript correctness checks with Node globals. Its `@eslint/js` and `globals` dependencies are declared in `shared/packages/js/package.json` and installed through the shared npm workspace. The consumer configuration in `eslint.config.js` remains for applications. Rule implementations inside packages are syntax-checked by those packages’ own quality scripts. Tests remain opt-in.

Application lint fixes use `run-eslint.js`, which applies rules in priority order. Run it with `--folder .` from the application root to limit fixes to that application. See [Setting Up The Workspace](../setting-up-the-workspace.md#for-vue) for the application scripts.
