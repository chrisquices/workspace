---
name: testing-best-practices
description: "PHP and Laravel test design and review. Use when selecting coverage, naming or structuring tests, choosing assertions or test data, isolating dependencies, testing HTTP or security boundaries, improving suite performance, or reviewing test value. Use Pest for shared PHP package tests and apply Laravel guidance only to Laravel projects."
license: MIT
metadata:
  author: laravel
---

# Testing Best Practices

This skill guides PHP tests, including shared packages and Laravel applications. Shared PHP packages use Pest (`pestphp/pest`), installed once through `shared/packages/php/composer.json`; follow [package setup](../../packages/README.md#php) for installation and run `composer test` from the individual package directory.

For standalone packages, apply the general coverage, naming, data, and assertion guidance. Laravel-specific references and Artisan commands apply only to Laravel applications. Confirm Pest syntax against the installed version and official documentation; use `search-docs` for Laravel APIs when available.

## Consistency First

Read nearby tests before you choose syntax and organization.

A pattern repeated throughout the project is a convention, and project conventions take precedence over this skill. Follow them and give new tests the same structure.

These rules govern the tests you write now. An existing test that follows a project convention is not defective merely because it conflicts with this skill. Do not delete or rewrite it. If the convention has drawbacks, explain them and let the user decide.

## What to Test

Read this section before you write a test.

- Test observable behavior and application contracts. A test must pass after an implementation change if the behavior stays the same.
- Cover every changed decision and each applicable high-value failure mode. A decision is a branch, a validation, a calculation, or an authorization.
- Exercise declarations through behavior instead of repeating their text.
- Leave framework behavior to framework tests. Testing project configuration is not testing the framework. A constrained relationship, cast, scope, or validation rule belongs to this project.
- Keep every test that can detect a distinct defect. When two tests detect the same defect, trim the higher-layer test to one case and report the duplication. Do not delete an existing test.
- Write a feature test first. Write a unit test only for logic that does not use the framework.
- Write a feature test for every behavior reachable through a request. Real-browser tests require `pestphp/pest-plugin-browser` and a browser download. Add browser tooling only when the user requests real-browser tests.
- Judge an architecture test by the convention it protects, not by the rules above. An `arch()` test declares a rule for an entire directory, such as the parent class of every model, the classes that may use an enum, or the methods every factory declares. It intentionally checks declarations and fails when a new file breaks the convention.
- Use the test tools that the project installs. Add a new test dependency, plugin, or browser only after the user asks for it.

## How to Apply

1. Read the code under test. Read the tests in the same directory. Identify every decision in the code.
2. Select every applicable branch in the reference index. Read every selected reference.
3. Report each defect in the code before you write a test. Examples are a method with no body, a policy that no action calls, and a write action with no validation. Test the actual behavior. Report the defect to the user.
4. Write the tests. Run the smallest set of tests that covers the change. The tests must pass.
5. Check every applicable item in `references/review.md` and every selected reference. Resolve every mismatch before completion.

## Reference Index

Most changes need more than one reference.

| Subject | Reference File |
| --- | --- |
| Test framework features that may already do the work | [`references/finding-features.md`](references/finding-features.md) |
| File layout, test names, and groups | [`references/naming.md`](references/naming.md) |
| Arrange-act-assert and choosing the correct assertion | [`references/assertions.md`](references/assertions.md) |
| Endpoint coverage, authentication, authorization, tenant isolation, validation, and browser tests | [`references/endpoint-tests.md`](references/endpoint-tests.md) |
| Factories, test data ownership, and repeated input values | [`references/test-data.md`](references/test-data.md) |
| Fakes, mocks, outbound HTTP, time, randomness, and databases | [`references/isolation.md`](references/isolation.md) |
| Escaping, injection, cross-tenant access, and privilege checks | [`references/security.md`](references/security.md) |
| Environment and CI settings for a slow suite | [`references/performance.md`](references/performance.md) |
| Reviewing a test or suite | [`references/review.md`](references/review.md) |
