<?php

namespace Workspace\PHPStan\Controllers;

use Illuminate\Routing\Controller;
use PhpParser\Node;
use PhpParser\Node\Expr\MethodCall;
use PhpParser\Node\Expr\NullsafeMethodCall;
use PhpParser\Node\Expr\PropertyFetch;
use PhpParser\Node\Expr\Variable;
use PhpParser\Node\Identifier;
use PHPStan\Analyser\Scope;
use PHPStan\Rules\Rule;
use PHPStan\Rules\RuleError;
use PHPStan\Rules\RuleErrorBuilder;

/** @implements Rule<Node> */
class RequireRawSuffixForServiceGetResults implements Rule
{
    public function getNodeType(): string
    {
        return Node::class;
    }

    /** @return list<RuleError> */
    public function processNode(Node $node, Scope $scope): array
    {
        $controller = $scope->getClassReflection();

        if ($controller === null || (! $controller->is('App\\Http\\Controllers\\Controller') && ! $controller->is(Controller::class))) {
            return [];
        }

        if ((! $node instanceof Node\Expr\Assign && ! $node instanceof Node\Expr\AssignRef)
            || ! $node->var instanceof Variable
            || ! is_string($node->var->name)
            || str_ends_with($node->var->name, 'Raw')) {
            return [];
        }

        $call = $node->expr;

        if ((! $call instanceof MethodCall && ! $call instanceof NullsafeMethodCall)
            || ! $call->name instanceof Identifier
            || ! str_starts_with(strtolower($call->name->toString()), 'get')
            || $call->isFirstClassCallable()) {
            return [];
        }

        $service = $call->var;

        if (! $service instanceof PropertyFetch
            || ! $service->var instanceof Variable
            || $service->var->name !== 'this'
            || ! $service->name instanceof Identifier
            || ! str_ends_with($service->name->toString(), 'Service')) {
            return [];
        }

        return [
            RuleErrorBuilder::message("Variables assigned service get*() results in controllers must end in Raw. Rename \${$node->var->name} to \${$node->var->name}Raw.")
                ->identifier('workspace.controller.requireRawSuffixForServiceGetResults')
                ->line($node->var->getStartLine())
                ->build(),
        ];
    }
}
