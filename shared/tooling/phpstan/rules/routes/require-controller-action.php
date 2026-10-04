<?php

namespace Workspace\PHPStan\Routes;

use Illuminate\Routing\Route;
use Illuminate\Routing\RouteRegistrar;
use Illuminate\Routing\Router;
use Illuminate\Support\Facades\Route as RouteFacade;
use PhpParser\Node;
use PhpParser\Node\Expr;
use PhpParser\Node\Expr\Array_;
use PhpParser\Node\Expr\ClassConstFetch;
use PhpParser\Node\Expr\MethodCall;
use PhpParser\Node\Expr\NullsafeMethodCall;
use PhpParser\Node\Expr\StaticCall;
use PhpParser\Node\Identifier;
use PhpParser\Node\Name;
use PhpParser\Node\Scalar\Int_;
use PhpParser\Node\Scalar\String_;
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
class RequireControllerAction implements Rule
{
    private const ENDPOINTS = [
        'get', 'head', 'post', 'put', 'patch', 'delete', 'options', 'any', 'match', 'addroute', 'fallback',
        'redirect', 'permanentredirect', 'view', 'inertia', 'resource', 'apiresource', 'resources',
        'apiresources', 'softdeletableresources', 'singleton', 'apisingleton', 'singletons', 'apisingletons',
    ];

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

        $method = $this->methodName($node, $scope);

        if ($this->receiverKind($node, $scope) === null
            || ($method !== null && ! in_array($method, self::ENDPOINTS, true))) {
            return [];
        }

        return $this->enforceControllerAction($node, $scope);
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
     * @param RouteCall $call
     * @param list<string> $names
     */
    private function argument(Expr $call, int $position, array $names): ?Expr
    {
        $unpacked = false;

        foreach ($call->getArgs() as $index => $argument) {
            if ($argument->unpack) {
                $unpacked = true;

                continue;
            }

            if (($argument->name !== null && in_array($argument->name->toString(), $names, true))
                || ($argument->name === null && $index === $position && ! $unpacked)) {
                return $argument->value;
            }
        }

        return null;
    }

    /**
     * @param RouteCall $call
     * @return list<RuleError>
     */
    private function enforceControllerAction(Expr $call, Scope $scope): array
    {
        if ($this->methodName($call, $scope) === null) {
            return [$this->error($call, __FUNCTION__, 'Cannot determine what this dynamic routing call registers. Use a statically determinable routing method so its group and endpoint requirements can be checked.')];
        }

        if ($this->controllerAction($call, $scope) !== null) {
            return [];
        }

        return [$this->error($call, __FUNCTION__, "Every HTTP endpoint action must be a literal [SomeController::class, 'methodName'] pair with an explicit class and nonempty method. Replace shorthand and shortcut registrations with explicit controller routes. Every route group must relate to a model, module, or domain and use methods on a controller for that model, module, or domain.")];
    }

    /** @param RouteCall $call */
    private function controllerAction(Expr $call, Scope $scope): ?Name
    {
        $position = match ($this->methodName($call, $scope)) {
            'get', 'head', 'post', 'put', 'patch', 'delete', 'options', 'any' => 1,
            'match', 'addroute' => 2,
            'fallback' => 0,
            default => null,
        };
        $action = $position !== null ? $this->argument($call, $position, ['action']) : null;

        if ($action instanceof Array_ && count($action->items) === 2) {
            [$controller, $methodName] = $action->items;

            if (! $controller->unpack && ! $methodName->unpack && ! $controller->byRef && ! $methodName->byRef
                && ($controller->key === null || ($controller->key instanceof Int_ && $controller->key->value === 0))
                && ($methodName->key === null || ($methodName->key instanceof Int_ && $methodName->key->value === 1))
                && $controller->value instanceof ClassConstFetch && $controller->value->class instanceof Name
                && ! in_array(strtolower($controller->value->class->toString()), ['self', 'static', 'parent'], true)
                && $controller->value->name instanceof Identifier
                && strtolower($controller->value->name->toString()) === 'class'
                && $methodName->value instanceof String_ && $methodName->value->value !== '') {
                return $controller->value->class;
            }
        }

        return null;
    }

    private function error(Node $node, string $method, string $message): RuleError
    {
        return RuleErrorBuilder::message($message)
            ->identifier('workspace.route.'.$method)
            ->line($node->getStartLine())
            ->build();
    }
}
