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

/** @implements Rule<Node> */
class RequireMatchingUriAndRouteName implements Rule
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

        if (! $this->isCall($node) || $node->isFirstClassCallable()
            || ! in_array($this->methodName($node, $scope), self::ENDPOINTS, true)
            || $this->receiverKind($node, $scope) === null) {
            return [];
        }

        $name = $this->expectedEndpointName($node, $scope);

        if ($name === null || $this->literalEndpointName($this->endpointNameParts($node, $scope)) !== $name) {
            return [];
        }

        $uri = $this->localUri($node, $scope);

        if ($uri === null) {
            $message = 'Declare a statically determinable local route URI so it can be checked against the route name.';
        } else {
            $segments = explode('/', trim($uri, '/'));

            if (in_array($name, ['show', 'index'], true)) {
                if (! in_array($name, $segments, true)) {
                    return [];
                }

                $message = sprintf('A route named "%1$s" must omit the literal "%1$s" segment from its local URI.', $name);
            } else {
                if (end($segments) === $name) {
                    return [];
                }

                $message = sprintf('The local URI must end in "/%s" to match the route name.', $name);
            }
        }

        return [
            RuleErrorBuilder::message($message)
                ->identifier('workspace.route.requireMatchingUriAndRouteName')
                ->line($node->getStartLine())
                ->build(),
        ];
    }

    /** @param StaticCall|MethodCall|NullsafeMethodCall $call */
    private function localUri(Expr $call, Scope $scope): ?string
    {
        $method = $this->methodName($call, $scope);
        $position = in_array($method, ['match', 'addroute'], true) ? 1 : 0;
        $expression = $this->argument($call, $position, ['uri']);
        $uri = $expression === null ? null : $this->constantString($scope->getType($expression));

        if ($method === 'fallback') {
            $uri = '{fallbackPlaceholder}';
        }

        foreach ($this->endpointModifiers($call, $scope) as $method => $modifier) {
            if ($method === 'seturi') {
                $expression = $this->argument($modifier, 0, ['uri']);
                $uri = $expression === null ? null : $this->constantString($scope->getType($expression));
            }

            if ($method === 'prefix') {
                $expression = $this->argument($modifier, 0, ['prefix']);
                $type = $expression === null ? null : $scope->getType($expression);
                $prefix = $type === null ? null : ($type->isNull()->yes() ? '' : $this->constantString($type));
                $uri = $prefix !== null && $uri !== null ? trim($prefix, '/').'/'.ltrim($uri, '/') : null;
            }
        }

        return $uri;
    }
}
