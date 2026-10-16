# Package

- Use the target package under `shared/packages/js/` or `shared/packages/php/` as the working directory; exclude other packages and apps.
- Run `npm run quality:fix` for JavaScript or `composer quality:fix` for PHP from the package directory.
- Fix all violations reported by the `quality:fix` command.
- Read the package’s provider rules and its dependencies’ consumer rules, and fix their LLM-rule violations.
  - `<package>/rules/provider/MORE_RULES.md`
  - `<dependency>/rules/consumer/MORE_RULES.md`
