<?php

namespace Workspace\PHPStan\Routes;

use Illuminate\Routing\Route;
use Illuminate\Routing\Router;
use Illuminate\Routing\RouteRegistrar;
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
use PHPStan\Type\Constant\ConstantStringType;
use PHPStan\Type\MixedType;
use PHPStan\Type\ObjectType;
use PHPStan\Type\Type;
use PHPStan\Type\TypeCombinator;

/**
 * @implements Rule<Node>
 *
 * @phpstan-type RouteCall StaticCall|MethodCall|NullsafeMethodCall
 * @phpstan-type Attributes array{values: array<string, Type>, unknown: bool}
 * @phpstan-type Group array{call: RouteCall, attributes: Attributes, callback: Expr|null}
 */
class RequireMatchingPrefixAndName implements Rule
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

        if ($method !== 'group' && ! in_array($method, self::ENDPOINTS, true)) {
            return [];
        }

        if ($this->receiverKind($node, $scope) === null) {
            return [];
        }

        if ($method !== 'group') {
            return [];
        }

        $group = $this->describeGroup($node, $scope);

        return $this->enforcePrefixNameMatch($group);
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
     * @param  RouteCall  $call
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
     * @return Group
     */
    private function describeGroup(Expr $call, Scope $scope): array
    {
        if ($this->receiverKind($call, $scope) === 'router') {
            $expression = $this->argument($call, 0, ['attributes']);
            $attributes = ['values' => [], 'unknown' => true];

            if ($expression !== null) {
                $type = $scope->getType($expression);
                $attributes['unknown'] = ! $type->isConstantArray()->yes();

                // Laravel's literal group attributes use "as". "name" is a
                // registrar method alias, not an alias inside this array.
                foreach (['prefix', 'as', 'middleware'] as $key) {
                    $offset = new ConstantStringType($key);
                    $presence = $type->hasOffsetValueType($offset);

                    if ($presence->yes()) {
                        $attributes['values'][$key] = $type->getOffsetValueType($offset);
                    } elseif ($presence->maybe()) {
                        $attributes['unknown'] = true;
                    }
                }
            }

            $callback = $this->argument($call, 1, ['routes']);
        } else {
            $attributes = $this->fluentAttributes($call, $scope);
            $callback = $this->argument($call, 0, ['callback']);
        }

        return ['call' => $call, 'attributes' => $attributes, 'callback' => $callback];
    }

    /**
     * Return attributes in effect BEFORE a registration. Registrar writes
     * overwrite earlier values; modifiers after group() cannot affect it.
     *
     * @param  RouteCall  $call
     * @return Attributes
     */
    private function fluentAttributes(Expr $call, Scope $scope): array
    {
        if ($call instanceof StaticCall || $this->receiverKind($call, $scope) === 'router') {
            $values = [];
            $unknown = false;

            return ['values' => $values, 'unknown' => $unknown];
        }

        $previous = $call->var;

        if (! $this->isCall($previous) || $previous->isFirstClassCallable()
            || $this->receiverKind($previous, $scope) === null) {

            // A registrar supplied by a variable/helper has unproven state.
            $values = [];
            $unknown = true;

            return ['values' => $values, 'unknown' => $unknown];
        }

        $attributes = $this->fluentAttributes($previous, $scope);
        $method = $this->methodName($previous, $scope);

        if ($method === null) {
            $values = [];
            $unknown = true;

            return ['values' => $values, 'unknown' => $unknown];
        }

        $key = $method === 'name' ? 'as' : $method;

        // Router/registrar magic attribute methods consume numeric argument
        // zero; unlike real methods they do not bind a named argument.
        $value = $this->argument($previous, 0, []);

        if ($method === 'attribute') {
            $keyExpression = $this->argument($previous, 0, ['key']);
            $keyType = $keyExpression !== null ? $scope->getType($keyExpression) : null;
            $key = ($keyType !== null && count($keyType->getConstantStrings()) === 1 && $keyType->isConstantScalarValue()->yes()) ? $keyType->getConstantStrings()[0]->getValue() : null;
            $key = $key === 'name' ? 'as' : $key;
            $value = $this->argument($previous, 1, ['value']);

            if ($key === null) {

                // An unknown write could replace any previously set value.
                $attributes['unknown'] = true;

                foreach ($attributes['values'] as $attribute => $type) {
                    $attributes['values'][$attribute] = new MixedType;
                }
            }
        }

        if (in_array($key, ['prefix', 'as', 'middleware'], true)) {
            $attributes['values'][$key] = $value !== null ? $scope->getType($value) : new MixedType;
        }

        return $attributes;
    }

    /**
     * @param  RouteCall  $call
     * @param  list<string>  $names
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
     * @param  Group  $group
     * @return list<RuleError>
     */
    private function enforcePrefixNameMatch(array $group): array
    {
        $attributes = $group['attributes'];
        $prefix = $attributes['values']['prefix'] ?? null;
        $name = $attributes['values']['as'] ?? null;

        if ($prefix !== null && $name === null) {

            // Missing names belong exclusively to enforceGroupName().
            return [];
        }

        if ($prefix === null) {
            if ($attributes['unknown']) {
                return [$this->error($group['call'], __FUNCTION__, 'Cannot determine the local prefix/name attributes of this group. Declare them explicitly with statically determinable values.')];
            }

            return [];
        }

        if (! (count($prefix->getConstantStrings()) === 1 && $prefix->isConstantScalarValue()->yes()) || ! (count($name->getConstantStrings()) === 1 && $name->isConstantScalarValue()->yes())) {
            return [$this->error($group['call'], __FUNCTION__, 'Cannot determine whether this group name matches its local prefix. Use statically determinable string values.')];
        }

        $expected = $prefix->getConstantStrings()[0]->getValue() === '' ? '' : $prefix->getConstantStrings()[0]->getValue().'.';

        if ($name->getConstantStrings()[0]->getValue() === $expected) {
            return [];
        }

        return [$this->error($group['call'], __FUNCTION__, sprintf('The group name must be exactly %s for the local prefix %s.', var_export($expected, true), var_export($prefix->getConstantStrings()[0]->getValue(), true)))];
    }

    private function error(Node $node, string $method, string $message): RuleError
    {
        return RuleErrorBuilder::message($message)
            ->identifier('workspace.route.'.$method)
            ->line($node->getStartLine())
            ->build();
    }
}
