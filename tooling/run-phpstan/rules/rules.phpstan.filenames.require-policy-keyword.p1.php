<?php

namespace Workspace\PHPStan\Meta;

use PhpParser\Node;
use PHPStan\Analyser\Scope;
use PHPStan\Node\FileNode;
use PHPStan\Rules\Rule;
use PHPStan\Rules\RuleError;
use PHPStan\Rules\RuleErrorBuilder;

/** @implements Rule<FileNode> */
class RequirePolicyKeyword implements Rule
{
    use RuleFile;

    public function getNodeType(): string
    {
        return FileNode::class;
    }

    /** @return list<RuleError> */
    public function processNode(Node $node, Scope $scope): array
    {
        $path = $this->relativeRulePath($scope);

        if ($path === null) {
            return [];
        }

        $parts = explode('.', basename($path));

        if (count($parts) === 6 && preg_match('/^(?:ban|require)-[a-z0-9]+(?:-[a-z0-9]+)*$/D', $parts[3]) === 1) {
            return [];
        }

        return [
            RuleErrorBuilder::message('Start the rule filename action with ban- or require-, followed by the behavior.')
                ->identifier('workspace.phpstan.filenames.requirePolicyKeyword')
                ->line(1)
                ->build(),
        ];
    }
}
