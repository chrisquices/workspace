Read and follow: ../../AGENTS.md
Read and follow: README.md

## Reinforce existing static-analysis rules

Apply the intent of the linked rules even when a particular implementation passes ESLint or PHPStan. Do not bypass a restriction through callbacks, private methods, aliases, wrappers, or weaker types. Preserve required behavior when moving it to the appropriate layer.

### Controllers

- Delegate iteration, calculations, and model operations to the layers permitted by the existing rules.
- Do not replace forbidden loops with collection callbacks or move business logic into private controller methods merely to pass analysis.
- Existing rules: [consumer.laravel.controllers.ban-loops.p1.php](../../shared/tooling/config-phpstan/rules/consumer.laravel.controllers.ban-loops.p1.php), [consumer.laravel.controllers.ban-arithmetic.p1.php](../../shared/tooling/config-phpstan/rules/consumer.laravel.controllers.ban-arithmetic.p1.php), [consumer.laravel.controllers.ban-direct-model-usage.p1.php](../../shared/tooling/config-phpstan/rules/consumer.laravel.controllers.ban-direct-model-usage.p1.php).

### Requests and validation

- Put request validation in Form Requests and consume validated input in controllers.
- Do not recreate request validation through controller conditionals or mix raw input back into validated data.
- Existing rules: [consumer.laravel.controllers.ban-inline-request-validation.p1.php](../../shared/tooling/config-phpstan/rules/consumer.laravel.controllers.ban-inline-request-validation.p1.php), [consumer.laravel.controllers.ban-unvalidated-form-request-input.p1.php](../../shared/tooling/config-phpstan/rules/consumer.laravel.controllers.ban-unvalidated-form-request-input.p1.php).

### Services

- Accept explicit values and identifiers rather than Request objects or Eloquent models.
- Do not disguise requests or models inside generic arrays or objects to bypass parameter checks.
- Leave HTTP, Inertia, and resource response construction to callers.
- Existing rules: [consumer.laravel.service-parameters.ban-http-requests.p1.php](../../shared/tooling/config-phpstan/rules/consumer.laravel.service-parameters.ban-http-requests.p1.php), [consumer.laravel.service-parameters.ban-eloquent-models.p1.php](../../shared/tooling/config-phpstan/rules/consumer.laravel.service-parameters.ban-eloquent-models.p1.php), [consumer.laravel.services.ban-http-and-inertia-responses.p1.php](../../shared/tooling/config-phpstan/rules/consumer.laravel.services.ban-http-and-inertia-responses.p1.php), [consumer.laravel.services.ban-resource-responses.p1.php](../../shared/tooling/config-phpstan/rules/consumer.laravel.services.ban-resource-responses.p1.php).

### Models

- Keep declared methods limited to relationships and local scopes supported by the existing rules.
- Relationship and scope definitions may construct queries, but must not retrieve data.
- Do not disguise business workflows as scopes or relationship methods. Preserve legitimate behavior by moving it to a service or obtaining explicit support in the rules, rather than deleting it to silence a violation.
- Existing rules: [consumer.laravel.models.require-allowed-methods.p1.php](../../shared/tooling/config-phpstan/rules/consumer.laravel.models.require-allowed-methods.p1.php), [consumer.laravel.eloquent-queries.require-service-layer.p1.php](../../shared/tooling/config-phpstan/rules/consumer.laravel.eloquent-queries.require-service-layer.p1.php).

### Policies

- Keep policies focused on authorization decisions. Delegate database operations to services and calculations to a service or helper as permitted by the existing rules.
- Do not hide calculations or database workflows inside callbacks or private policy methods.
- Existing rules: [consumer.laravel.policies.ban-database-operations.p1.php](../../shared/tooling/config-phpstan/rules/consumer.laravel.policies.ban-database-operations.p1.php), [consumer.laravel.policies.ban-arithmetic.p1.php](../../shared/tooling/config-phpstan/rules/consumer.laravel.policies.ban-arithmetic.p1.php).

### Vue and UI

- Use shared UI primitives. Do not replace a forbidden native button with a clickable div to bypass the rule.
- Keep click handlers to a method reference or one direct call. Do not hide multi-step inline handlers in expressions; put the workflow in an action method.
- Existing rules: [consumer.ui.buttons.require-conventions.p2.js](../../shared/tooling/runner-eslint/rules/consumer.ui.buttons.require-conventions.p2.js), [consumer.vue.events.require-single-method-click-handlers.p1.js](../../shared/tooling/runner-eslint/rules/consumer.vue.events.require-single-method-click-handlers.p1.js).
