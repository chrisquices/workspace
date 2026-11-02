<?php

namespace Workspace\PHPStan\Controllers;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Routing\Controller;
use PhpParser\Node;
use PhpParser\Node\Expr\MethodCall;
use PhpParser\Node\Expr\NullsafeMethodCall;
use PhpParser\Node\Identifier;
use PhpParser\Node\Scalar\String_;
use PHPStan\Analyser\Scope;
use PHPStan\Rules\Rule;
use PHPStan\Rules\RuleError;
use PHPStan\Rules\RuleErrorBuilder;
use PHPStan\Type\ObjectType;
use PHPStan\Type\TypeCombinator;

/** @implements Rule<Node> */
class NoFormRequestAll implements Rule
{
    public function getNodeType(): string
    {
        return Node::class;
    }

    /** @return list<RuleError> */
    public function processNode(Node $node, Scope $scope): array
    {
        if ((! $node instanceof MethodCall && ! $node instanceof NullsafeMethodCall)
            || $node->getAttribute('virtualNullsafeMethodCall', false)
            || $node->isFirstClassCallable()
            || (! $node->name instanceof Identifier && ! $node->name instanceof String_)) {
            return [];
        }

        $method = $node->name instanceof Identifier ? $node->name->toString() : $node->name->value;

        if (strtolower($method) !== 'all') {
            return [];
        }

        $controller = $scope->getClassReflection();
        $namespace = $scope->getNamespace() ?? '';

        if ($controller === null || (! $controller->is('App\\Http\\Controllers\\Controller')
            && ! $controller->is(Controller::class)
            && $namespace !== 'App\\Http\\Controllers'
            && ! str_starts_with($namespace, 'App\\Http\\Controllers\\'))) {
            return [];
        }

        $receiver = TypeCombinator::removeNull($scope->getType($node->var));

        if (! (new ObjectType(FormRequest::class))->isSuperTypeOf($receiver)->yes()) {
            return [];
        }

        return [
            RuleErrorBuilder::message('Controllers must not call all() on a Form Request. Read validated input with validated() instead.')
                ->identifier('workspace.controller.noFormRequestAll')
                ->line($node->getStartLine())
                ->build(),
        ];
    }
}
