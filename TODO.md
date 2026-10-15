# UI Interactions: Deterministic ESLint Enforcement Candidates

Based on the README, these are the ESLint candidates. **Direct** means ESLint can enforce the stated code shape. **Partial** means it can catch specific violations, but cannot prove the entire requirement.

| Area | README requirement | What ESLint could enforce | Coverage |
|---|---|---|---|
| Naming | Functions use the allowed prefixes or whole-word verbs | Check declarations, named expressions, and function-valued bindings against the README’s vocabulary. | Direct |
| Imports | Consumers use explicit package subpaths | Reject relative paths or filesystem aliases reaching into the package. This requires running the rule on consumers too. | Direct |
| Boundaries | Engines remain framework-independent | Reject imports from configured frameworks and application directories. Framework-specific behavior without imports still needs review. | Partial |
| Boundaries | Engine-specific helpers stay with their engine | Restrict imports between engine implementation folders, allowing designated shared utilities. Deciding whether a helper is genuinely reusable remains manual. | Partial |
| Factories | Each engine instance lives inside one factory closure | Require the agreed exported factory structure and keep identified instance declarations inside it. | Partial |
| Factories | No classes or `this` for instance state | Reject classes and `this` in engine implementations. | Direct |
| Factories | No shared globals for instance state | Reject module-level mutable bindings and identifiable mutations of module-level objects. Indirect mutation is harder to prove. | Partial |
| Factories | Only pure, stateless helpers live at module scope | Flag module-level helpers that reference mutable external state or perform known side effects. General purity cannot be proven. | Partial |
| Regions | Use comment regions to group engine sections | Check region markers, pairing, nesting, and whether relevant statements are enclosed. | Direct |
| Regions | Related logic stays in cohesive domains | Check placement of explicitly identified functions or declarations within named regions. ESLint cannot decide domain cohesion generally. | Partial |
| Regions | Families of declarations are not partially scattered | Enforce placement for explicitly defined families, such as a named group of state getters. Identifying every conceptual family needs judgment. | Partial |
| Regions | State declarations precede behavior within a region | Check ordering of identified state declarations and functions. | Direct |
| Regions | Public methods precede private machinery | Derive public methods from the returned handle and check their positions within a region, with the documented factory exception. | Partial |
| Regions | Data-shape factories sit immediately before their heaviest consumer | Check adjacency once the relevant factory/consumer relationship is specified. “Heaviest consumer” needs a precise definition first. | Partial |
| Initialization | One `init()` contains the boot sequence | Require one instance-level `init()` and flag recognized setup operations outside it. Whether it contains the entire boot sequence needs review. | Partial |
| Initialization | Initialization happens after all regions | Check the position of the `init()` declaration and invocation against region boundaries. | Direct |
| Initialization | Factory ends with `init();` followed by its public handle | Check the final two statements of the engine factory. | Direct |
| Initialization | Call `init()` once | Require exactly one direct call in the factory and reject other references that could invoke it indirectly. | Direct |
| Public API | Return a flat handle of bare-name references | Require an object literal containing shorthand references; reject spreads, wrappers, getters, and inline methods. | Direct |
| Object style | Public handles and config use shorthand for closed-over names | Require shorthand where the property key and referenced variable match, in identified public/config contexts. | Direct |
| Object style | Internal data-shape factories use explicit properties | Require `key: value` syntax in identified data-shape factories. Automatically identifying all such factories is less reliable. | Partial |
| Object style | Destructure returned results with shorthand | Check shorthand syntax in object-destructuring patterns. | Direct |
| Config | Destructure config values with inline defaults | Require the config destructuring pattern and defaults where the contract specifies them. Type-aware checks could compare keys with the config type. | Partial |
| Config | Follow destructuring immediately with `validateConfig()` | Check adjacency and require one direct validation call. | Direct |
| Config | Validate all configuration at the boundary | Check that known config fields are referenced by validation and that validation precedes setup. This cannot prove the checks are sufficient. | Partial |
| Validation | Creation errors are clear and prefixed | Check statically known validation-error messages for the factory prefix and an agreed format. Clarity remains editorial. | Partial |
| Validation | Primary DOM arguments use capability checks, not `instanceof` | Reject DOM-constructor `instanceof` checks in boundary validation; require specified capability checks where the contract is explicit. | Partial |
| Validation | Boolean guards reflect whether an option has a default | Compare destructured defaults with recognized validation expressions; flag redundant or missing `undefined` guards. | Direct |
| Validation | Counts use `Number.isInteger`; sizes use `Number.isFinite` | Check predicates against an explicit classification of options as counts or sizes. ESLint cannot infer those meanings reliably from names alone. | Partial |
| Validation | Cross-field checks follow individual checks | Check ordering for recognized validation patterns and specified dependencies. | Partial |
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
