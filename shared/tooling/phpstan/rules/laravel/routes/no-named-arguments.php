<?php

namespace Workspace\PHPStan\Routes;

use Illuminate\Routing\PendingResourceRegistration;
use Illuminate\Routing\PendingSingletonResourceRegistration;
use Illuminate\Routing\Route;
use Illuminate\Routing\RouteRegistrar;
use Illuminate\Routing\Router;
use Illuminate\Support\Facades\Route as RouteFacade;
use PhpParser\Node;
use PhpParser\Node\Expr;
use PhpParser\Node\Expr\MethodCall;
use PhpParser\Node\Expr\NullsafeMethodCall;
use PhpParser\Node\Expr\StaticCall;
use PhpParser\Node\Identifier;
use PhpParser\Node\Name;
use PHPStan\Analyser\Scope;
use PHPStan\Node\FileNode;
use PHPStan\Rules\Rule;
use PHPStan\Rules\RuleError;
use PHPStan\Rules\RuleErrorBuilder;
use PHPStan\Type\ObjectType;
use PHPStan\Type\TypeCombinator;

/**
 * @implements Rule<Node>
 * @phpstan-type RouteCall StaticCall|MethodCall|NullsafeMethodCall
 */
class NoNamedArguments implements Rule
{
    private const ATTRIBUTES = [
        'as', 'name', 'prefix', 'middleware', 'controller', 'domain', 'namespace', 'where', 'can',
        'scopebindings', 'withoutscopedbindings', 'withoutmiddleware', 'missing', 'metadata',
    ];

    /** @var \WeakMap<Node, bool>|null */
    private ?\WeakMap $processed = null;

    private ?FileNode $fileNode = null;

    public function __construct(private readonly FileNodeIndex $fileNodes) {}

    public function getNodeType(): string
    {
        return Node::class;
    }

    /** @return list<RuleError> */
    public function processNode(Node $node, Scope $scope): array
    {
        if ($this->fileNode !== $this->fileNodes->fileNode()) {
            $this->fileNode = $this->fileNodes->fileNode();
            $this->processed = new \WeakMap;
        }

        if (! $this->fileNodes->contains($node, $scope->getFile())
            || $this->processed === null || isset($this->processed[$node])) {
            return [];
        }

        $this->processed[$node] = true;

        if (! $this->isCall($node) || $node->isFirstClassCallable()) {
            return [];
        }

        return $this->noNamedArguments($node, $scope);
    }

    /** @phpstan-assert-if-true RouteCall $node */
    private function isCall(Node $node): bool
    {
        return $node instanceof StaticCall || $node instanceof MethodCall || $node instanceof NullsafeMethodCall;
    }

    /** @param RouteCall $call */
    private function methodName(Expr $call, Scope $scope): ?string
    {
        if ($call->name instanceof Identifier) {
            return strtolower($call->name->toString());
        }

        $type = $scope->getType($call->name);

        return (count($type->getConstantStrings()) === 1 && $type->isConstantScalarValue()->yes()) ? strtolower($type->getConstantStrings()[0]->getValue()) : null;
    }

    /**
     * Classify the receiver, not the result: Route::get(...)->fallback()
     * modifies a Route and must not be mistaken for Router::fallback(...).
     *
     * @param RouteCall $call
     * @return 'router'|'registrar'|null
     */
    private function receiverKind(Expr $call, Scope $scope): ?string
    {
        $receiver = $call instanceof StaticCall ? $call->class : $call->var;

        if ($receiver instanceof Name) {
            $type = $scope->resolveTypeByName($receiver);
        } else {
            $type = $scope->getType($receiver);

            if ($call instanceof StaticCall) {
                $type = $type->getObjectTypeOrClassStringObjectType();
            }
        }

        $type = TypeCombinator::removeNull($type);

        if ((new ObjectType(RouteFacade::class))->isSuperTypeOf($type)->yes()
            || (new ObjectType(Router::class))->isSuperTypeOf($type)->yes()) {
            return 'router';
        }

        if ((new ObjectType(RouteRegistrar::class))->isSuperTypeOf($type)->yes()) {
            return 'registrar';
        }

        // Facade magic methods may have incomplete return types. Follow only
        // Laravel's known fluent operations from a proven routing receiver.
        if ($receiver instanceof Expr && $this->isCall($receiver)
            && ! $receiver->isFirstClassCallable()) {
            $kind = $this->receiverKind($receiver, $scope);
            $method = $this->methodName($receiver, $scope);

            if ($kind !== null && (in_array($method, self::ATTRIBUTES, true)
                || $method === 'attribute' || ($method !== null && str_starts_with($method, 'where'))
                || ($method === 'group' && $kind === 'registrar'))) {
                return 'registrar';
            }
        }

        return null;
    }

    /**
     * @param  RouteCall  $call
     * @return list<RuleError>
     */
    private function noNamedArguments(Expr $call, Scope $scope): array
    {
        $errors = [];

        foreach ($call->getArgs() as $argument) {
            if ($argument->name !== null) {
                $errors[] = $this->error($argument, __FUNCTION__, sprintf('Route declarations must use positional arguments. Remove the "%s:" label and pass the value in the declared parameter order.', $argument->name->toString()));
            }
        }

        if ($errors === [] || $this->receiverKind($call, $scope) !== null) {
            return $errors;
        }

        // Endpoint modifiers operate on Route or pending resource objects,
        // whereas group declarations operate on Router or RouteRegistrar.
        $receiver = $call instanceof StaticCall ? $call->class : $call->var;
        $type = $receiver instanceof Name ? $scope->resolveTypeByName($receiver) : $scope->getType($receiver);

        if ($call instanceof StaticCall) {
            $type = $type->getObjectTypeOrClassStringObjectType();
        }

        $routingType = TypeCombinator::union(new ObjectType(Route::class), new ObjectType(PendingResourceRegistration::class), new ObjectType(PendingSingletonResourceRegistration::class));

        return $routingType->isSuperTypeOf(TypeCombinator::removeNull($type))->yes() ? $errors : [];
    }

    private function error(Node $node, string $method, string $message): RuleError
    {
        return RuleErrorBuilder::message($message)
            ->identifier('workspace.route.'.$method)
            ->line($node->getStartLine())
            ->build();
    }
}
