# Shared

- Use `shared/` as the working directory; exclude `apps/`.
- Run `composer quality:fix` from `shared/`;
- Fix all violations reported by the `composer quality:fix` command.
- Read each package’s Rules README.md and fix its LLM-rule violations.
  - `<package>/rules/provider/README.md`
  - `<package>/rules/consumer/README.md`
