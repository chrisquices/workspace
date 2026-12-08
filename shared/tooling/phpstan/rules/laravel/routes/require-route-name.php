<?php

namespace Workspace\PHPStan\Routes;

use PhpParser\Node;
use PhpParser\Node\Expr;
use PhpParser\Node\Expr\MethodCall;
use PhpParser\Node\Expr\NullsafeMethodCall;
use PhpParser\Node\Expr\StaticCall;
use PHPStan\Analyser\Scope;
use PHPStan\Node\FileNode;
use PHPStan\Rules\Rule;
use PHPStan\Rules\RuleError;
use PHPStan\Rules\RuleErrorBuilder;

/**
 * @implements Rule<Node>
 * @phpstan-type RouteCall StaticCall|MethodCall|NullsafeMethodCall
 */
class RequireRouteName implements Rule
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

        $method = $this->methodName($node, $scope);

        if ($method !== 'group' && ! in_array($method, self::ENDPOINTS, true)) {
            return [];
        }

        if ($this->receiverKind($node, $scope) === null) {
            return [];
        }

        if ($method === 'group') {
            return [];
        }

        return $this->enforceRouteName($node, $scope);
    }

    /**
     * @param RouteCall $call
     * @return list<RuleError>
     */
    private function enforceRouteName(Expr $call, Scope $scope): array
    {
        $parts = $this->endpointNameParts($call, $scope);

        foreach ($parts as $part) {
            if ($part->isNonEmptyString()->yes()) {
                $name = $this->literalEndpointName($parts);

                if ($name !== null && str_contains($name, '.')) {
                    return [
                        RuleErrorBuilder::message(sprintf('The local route name "%s" must be a single segment. Declare the namespace on the enclosing route group.', $name))
                            ->identifier('workspace.route.requireSingleSegmentRouteName')
                            ->line($call->getStartLine())
                            ->build(),
                    ];
                }

                $expected = $this->expectedEndpointName($call, $scope);

                if ($expected === null || $name === $expected) {
                    return [];
                }

                return [
                    RuleErrorBuilder::message(sprintf('The local route name must be "%s", the controller method in kebab case.', $expected))
                        ->identifier('workspace.route.requireNameMatchingControllerMethod')
                        ->line($call->getStartLine())
                        ->build(),
                ];
            }
        }

        return [
            RuleErrorBuilder::message('Every HTTP endpoint must explicitly declare a statically provable nonempty route name in its registration chain. An inherited group name is insufficient.')
                ->identifier('workspace.route.'.__FUNCTION__)
                ->line($call->getStartLine())
                ->build(),
        ];
    }
}
