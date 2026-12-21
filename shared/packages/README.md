# Shared packages

JavaScript packages live under `js/`. The `workspace-packages` manifest in
`js/package.json` owns public exports and package runtime dependencies. Install
dependencies from `shared/`; npm maintains `shared/package-lock.json`.

## UI engines

UI engines live under `js/ui-engines/<engine>/`. They own reusable behavior,
state, configuration, and resource cleanup independently of application domains
and rendering frameworks. Canvas is the reference for nested configuration;
Video is the reference for the standard engine factory layout.

### Files and imports

- `index.ts` exposes the factory and public types; `types.ts` defines contracts.
- Keep helpers with their owning engine when separate files clarify ownership.
- Use `#ui-engines/<engine>/<module>` for private implementation imports.
- Consumers use `workspace-packages/ui-engines/<engine>` and documented public
  subpaths. Register additional public entry points explicitly in `js/package.json`.
- Keep Vue bindings in a separate `vue.ts` entry point. The engine core must not
  import Vue or application-specific code.
- Declare runtime dependencies in `js/package.json`, including dependencies used
  by optional public adapters. Import adapters separately so the core does not
  eagerly load their rendering framework.

### Factory and lifecycle

Expose a `createX(options)` factory with a typed handle. Validate host capabilities
without cross-realm DOM `instanceof` checks. Engines that need a DOM host derive
their document and window from that host; headless engines need not invent one.

Organize the factory into Configuration, Init, Event Listeners, State, Reactive
Configuration, Error Handling, responsibility-specific regions, and Destroy.
Initialize once after declarations and return direct references in the public
handle. Keep each feature's state and operations together.

Track listeners, timers, requests, subscriptions, and other owned resources.
`destroy()` is idempotent, releases those resources, and prevents pending work
from publishing state or reviving the engine. Do not release resources owned by
another engine or the consumer.

### Configuration

Require an explicit `config` object. Use nested groups named for their purpose,
with `enabled` for feature switches and callbacks under `events`. Keep initial
defaults, validation, public types, and runtime updates consistent.

Use the shared `captureEngineConfig` and `createEngineConfig` helpers for engines
whose public configuration maps to engine-owned fields. Canvas uses the underlying
`createReactiveConfig` primitive for its document-oriented configuration.

Reject unknown settings and invalid values rather than silently correcting them.
Validate a partial group update before committing it; preserve omitted settings
and honor explicitly clearable optional values. Updating configuration must retain
the engine instance and unrelated state. Expose defensive configuration snapshots.

### State and errors

Expose `getState()`, `subscribe(listener)`, and `destroy()` alongside domain
actions. Snapshots must include persistent observable conditions and must not
expose mutable internal collections. Notify only when observable state changes.

Reuse `createNotifier`, `createErrorReporter`, and `callConsumer` from shared core.
Isolate consumer notification callbacks. Reject invalid programmer input with
clear exceptions; report operational failures through the documented error
contract, using stable kebab-case IDs. Guard asynchronous completions and actions
after destruction.

### Verification

Run `npm run quality:check` from `shared/` for the configured lint checks. This
command does not run tests or type checking. `shared/tsconfig.json` supplies the
shared TypeScript configuration. Tests remain separate and opt-in.

The legacy engine-provider rules currently require migration to the active
ESLint naming, discovery, and source-scoping conventions. Until that migration
is complete, a normal lint run may stop at rule-definition validation; this is
not evidence that an engine passed lint. See the [shared ESLint configuration](../tooling/runner-eslint/eslint.config.js)
for the current rule scopes.
