# App

- Use `apps/<app>/` as the working directory; exclude other apps and shared package implementations.
- Remove `vp check` and `vp check --fix` from the app's scripts and quality aggregates if present; preserve Vite Plus build and development scripts.
- Run the app’s `quality:fix` commands from its manifests: `composer quality:fix` and/or `npm run quality:fix`; do not run npm separately if Composer already runs it.
- Fix all violations reported by the `quality:fix` commands.
- Read the app’s applicable LLM rules and each package’s generated consumer rules, and fix their LLM-rule violations where the app uses that package.
  - `<package>/rules/consumer/MORE_RULES.md`
