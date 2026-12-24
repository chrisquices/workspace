<?php

namespace Workspace\PHPStan\Routes;

use PhpParser\Node;
use PhpParser\Node\Expr\Array_;
use PhpParser\Node\Expr\FuncCall;
use PhpParser\Node\Expr\Variable;
use PhpParser\Node\Name;
use PHPStan\Analyser\Scope;
use PHPStan\Reflection\ReflectionProvider;
use PHPStan\Rules\Rule;
use PHPStan\Rules\RuleError;
use PHPStan\Rules\RuleErrorBuilder;

/** @implements Rule<FuncCall> */
class RequireVariablesInRouteParameters implements Rule
{
    public function __construct(private readonly ReflectionProvider $reflectionProvider) {}

    public function getNodeType(): string
    {
        return FuncCall::class;
    }

    /** @return list<RuleError> */
    public function processNode(Node $node, Scope $scope): array
    {
        if ($node->isFirstClassCallable() || ! $node->name instanceof Name
            || strtolower(ltrim($this->reflectionProvider->resolveFunctionName($node->name, $scope) ?? '', '\\')) !== 'to_route') {
            return [];
        }

        $parameters = $this->parameterArray($node);

        if ($parameters === null) {
            return [];
        }

        $errors = [];

        foreach ($parameters->items as $item) {
            if ($item->key === null || ($item->value instanceof Variable && is_string($item->value->name))) {
                continue;
            }

            $errors[] = RuleErrorBuilder::message('Each keyed to_route() parameter must use a plain named variable. Assign the value to a variable before calling to_route().')
                ->identifier('workspace.routeParameters.requireVariables')
                ->line($item->value->getStartLine())
                ->build();
        }

        return $errors;
    }

    private function parameterArray(FuncCall $call): ?Array_
    {
        $arguments = $call->getArgs();

        foreach ($arguments as $position => $argument) {
            if ($argument->unpack) {
                continue;
            }

            if ($argument->name?->toString() === 'parameters'
                || ($position === 1 && $argument->name === null && ! $arguments[0]->unpack)) {
                return $argument->value instanceof Array_ ? $argument->value : null;
            }
        }

        return null;
    }
}
