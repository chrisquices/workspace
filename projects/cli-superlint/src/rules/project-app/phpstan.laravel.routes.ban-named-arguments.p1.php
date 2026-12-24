<?php

namespace Workspace\PHPStan\Routes;

use PhpParser\Node;
use PhpParser\Node\Expr;
use PhpParser\Node\Expr\MethodCall;
use PhpParser\Node\Expr\NullsafeMethodCall;
use PhpParser\Node\Expr\StaticCall;
use PhpParser\Node\Name;
use PHPStan\Analyser\Scope;
use PHPStan\Node\FileNode;
use PHPStan\Rules\Rule;
use PHPStan\Rules\RuleError;
use PHPStan\Rules\RuleErrorBuilder;
use PHPStan\Type\ObjectType;
use PHPStan\Type\TypeCombinator;
use Workspace\PHPStan\LaravelTypes;

/**
 * @implements Rule<Node>
 * @phpstan-type RouteCall StaticCall|MethodCall|NullsafeMethodCall
 */
class NoNamedArguments implements Rule
{
    use RouteAnalysis;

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

    /**
     * @param  RouteCall  $call
     * @return list<RuleError>
     */
    private function noNamedArguments(Expr $call, Scope $scope): array
    {
        $errors = [];

        foreach ($call->getArgs() as $argument) {
            if ($argument->name !== null) {
                $errors[] = RuleErrorBuilder::message(sprintf('Route declarations must use positional arguments. Remove the "%s:" label and pass the value in the declared parameter order.', $argument->name->toString()))
                    ->identifier(str_replace('-', '', basename(__FILE__)))
                    ->line($argument->getStartLine())
                    ->build();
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

        $routingType = TypeCombinator::union(
            new ObjectType(LaravelTypes::ROUTE),
            new ObjectType(LaravelTypes::PENDING_RESOURCE_REGISTRATION),
            new ObjectType(LaravelTypes::PENDING_SINGLETON_RESOURCE_REGISTRATION),
        );

        return $routingType->isSuperTypeOf(TypeCombinator::removeNull($type))->yes() ? $errors : [];
    }
}
