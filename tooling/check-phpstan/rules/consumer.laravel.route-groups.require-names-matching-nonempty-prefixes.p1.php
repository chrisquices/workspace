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
use PHPStan\Type\Type;

/**
 * @implements Rule<Node>
 *
 * @phpstan-type RouteCall StaticCall|MethodCall|NullsafeMethodCall
 * @phpstan-type Attributes array{values: array<string, Type>, unknown: bool}
 * @phpstan-type Group array{call: RouteCall, attributes: Attributes, callback: Expr|null}
 */
class RequireMatchingPrefixAndName implements Rule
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

        if ($method !== 'group') {
            return [];
        }

        $group = $this->describeGroup($node, $scope);

        return $this->enforcePrefixNameMatch($group);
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

        if ($prefix === null && ! $attributes['unknown']) {
            return [];
        }

        if ($prefix === null) {
            $message = 'Cannot determine the local prefix/name attributes of this group. Declare them explicitly with statically determinable values.';
        } else {
            $prefixValue = $this->constantString($prefix);
            $nameValue = $name === null ? null : $this->constantString($name);

            if ($prefixValue !== null && trim($prefixValue, "/ \t\n\r\0\x0B") === '') {
                $message = 'A route group prefix must contain a nonempty path segment.';
            } elseif ($name === null) {
                return [];
            } elseif ($nameValue !== null && trim($nameValue) === '') {
                $message = 'A prefixed route group must have a nonempty name.';
            } elseif ($prefixValue === null || $nameValue === null) {
                $message = 'Cannot determine whether this group name matches its local prefix. Use statically determinable string values.';
            } else {
                $expected = $prefixValue.'.';

                if ($nameValue === $expected) {
                    return [];
                }

                $message = sprintf('The group name must be exactly %s for the local prefix %s.', var_export($expected, true), var_export($prefixValue, true));
            }
        }

        return [
            RuleErrorBuilder::message($message)
                ->identifier('workspace.route.'.__FUNCTION__)
                ->line($group['call']->getStartLine())
                ->build(),
        ];
    }
}
