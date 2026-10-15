# UI Interactions: Deterministic ESLint Enforcement Candidates

Based on the README, these are the ESLint candidates. **Direct** means ESLint can enforce the stated code shape. **Partial** means it can catch specific violations, but cannot prove the entire requirement.

| Area | README requirement | What ESLint could enforce | Coverage |
|---|---|---|---|
| Boundaries | Engines remain framework-independent | Reject imports from configured frameworks and application directories. Framework-specific behavior without imports still needs review. | Partial |
| Validation | Creation errors are clear and prefixed | Check statically known validation-error messages for the factory prefix and an agreed format. Clarity remains editorial. | Partial |
| Validation | Primary DOM arguments use capability checks, not `instanceof` | Reject DOM-constructor `instanceof` checks in boundary validation; require specified capability checks where the contract is explicit. | Partial |
| Validation | Boolean guards reflect whether an option has a default | Compare destructured defaults with recognized validation expressions; flag redundant or missing `undefined` guards. | Direct |
| Validation | Counts use `Number.isInteger`; sizes use `Number.isFinite` | Check predicates against an explicit classification of options as counts or sizes. ESLint cannot infer those meanings reliably from names alone. | Partial |
| Validation | Downstream code trusts validated values | Flag repeated validations and redundant presence checks for bindings whose defaults and validation are established. Avoid treating this as general proof that later checks are unnecessary. | Partial |
| Control flow | Use early-return guards for inapplicable cases | Detect agreed patterns such as unnecessary `else` after a return or a whole body nested under an invertible condition. It cannot determine every meaningful guard. | Partial |
| Listeners | Register listeners through the tracking helper | Reject direct `addEventListener` calls outside the designated helper. | Direct |
| Listeners | The helper records matching teardown | Check that recognized registration paths record removal with the same target, event, handler, and options. Actual cleanup still needs tests. | Partial |
| Listeners | Put listener registrations in `registerAllEventListeners()` | Restrict calls to the registration helper to that function. | Direct |
| Listeners | Group registrations by domain with standalone comments | Require standalone comments before registration groups. Whether the groups represent good domains remains manual. | Partial |
| Listeners | Keep option gates inside handlers | Reject recognized config-dependent conditions surrounding registration calls. Confirming that each handler has the correct gate requires more than syntax. | Partial |
| Listeners | Call `registerAllEventListeners()` once from `init()` | Require one direct call in `init()` and reject other calls or escaping references. | Direct |
| Callbacks | Route consumer callbacks through isolation | Track known config callbacks and flag direct invocation outside approved isolation helpers. Aliasing and callbacks passed through other functions complicate complete enforcement. | Partial |
| Errors | Use the shared `createErrorReporter` | Require the shared factory for recognized error reporting and reject direct calls to known `onError` callbacks. | Partial |
| Errors | Error IDs are stable kebab-case keys | Require literal kebab-case IDs at reporting sites. Stability across future edits needs a separate compatibility policy. | Partial |
| Lifecycle | Use one destroyed flag and guard mutating or async entry points | Require a designated flag and guards in explicitly identified functions. Determining every mutation and async re-entry point is not generally reliable. | Partial |
| Lifecycle | Destruction guards precede memoization hits | Check ordering in recognized cache-return patterns. | Partial |
| DOM ownership | Create nodes and attach document/window listeners through the host document | Reject unshadowed global `document`/`window` access and check recognized owner-document aliases. Full ownership tracking is harder. | Partial |
| State | Return defensive copies of owned collections | Flag direct returns or exposure of known internal collections. This cannot prove that every nested value is safely copied. | Partial |
| Storage | Treat restored data as untrusted | Track known storage reads and flag direct application, throwing validation, or immediate re-saving without recognized checks. General validation correctness remains outside ESLint. | Partial |
| Parity | Keep matching audio/video regions synchronized | Compare explicitly mapped structures or normalized syntax. This would need a custom cross-file check; identifying which differences are legitimate remains manual. | Partial |

The README also contains requirements that **should remain tests or review criteria**: notification deduplication, complete state snapshots, correct resource cleanup, safe async teardown, meaningful persistence guards, identity versus behavior setters, genuinely useful exports, appropriate abstraction, and choosing native browser mechanisms.

Before encoding rules, we should resolve the README’s inconsistent package-import examples and define the boundaries of its structural exceptions. Otherwise the tooling would enforce an ambiguity.

## Deferred Rules

- [ ] `require-init-call-after-regions.js` — Require the engine's `init();` call after the final region closes. Keep the `init()` declaration inside a region. Deferred for later; not implemented.

## LLM-Enforced Rules

- [ ] Related logic stays in cohesive domains — Review whether each region groups functions and state belonging to the same responsibility. Enforce through LLM review rather than deterministic ESLint checks.
- [ ] Families of declarations are not partially scattered — Keep each declaration family together unless every member has a domain-specific home. Review family membership and placement through LLM review rather than deterministic ESLint checks.
- [ ] Data-shape factories sit immediately before their heaviest consumer — Use LLM review to identify the main consumer and assess placement within the engine.

## Future Workspace-Wide Rules

- [ ] `no-relative-imports.js` — Apply across the entire workspace in the future. Reject relative imports, re-exports, dynamic imports, and `require()` paths in favor of configured aliases or package imports. Establish working aliases/package exports and decide any tooling/configuration exceptions before enabling it. Report-only. Deferred; do not implement now.
- [ ] no space between imports
- [ ] yes space between exports
- [ ] imports always in one liner
