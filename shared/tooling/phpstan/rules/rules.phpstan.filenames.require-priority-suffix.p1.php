<?php

namespace Workspace\PHPStan\Meta;

use PhpParser\Node;
use PHPStan\Analyser\Scope;
use PHPStan\Node\FileNode;
use PHPStan\Rules\Rule;
use PHPStan\Rules\RuleError;
use PHPStan\Rules\RuleErrorBuilder;

/** @implements Rule<FileNode> */
class RequirePrioritySuffix implements Rule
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

        if (preg_match('/\.p([0-9]+)\.php$/D', basename($path), $matches) === 1
            && strnatcmp(ltrim($matches[1], '0'), '9007199254740991') <= 0) {
            return [];
        }

        return [
            RuleErrorBuilder::message('End the rule filename with .p<number>.php using a nonnegative safe integer priority.')
                ->identifier('workspace.phpstan.filenames.requirePrioritySuffix')
                ->line(1)
                ->build(),
        ];
    }
}
