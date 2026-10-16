# Shared

- Use `shared/` as the working directory; exclude `apps/`.
- Run `composer quality:fix` from `shared/`;
- Fix all violations reported by the `composer quality:fix` command.
- Read each package's generated LLM rules and fix their violations.
  - `<package>/rules/provider/MORE_RULES.md`
  - `<package>/rules/consumer/MORE_RULES.md`
