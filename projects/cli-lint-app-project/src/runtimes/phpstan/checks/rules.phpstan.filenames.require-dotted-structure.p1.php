<?php

namespace Workspace\PHPStan\Meta;

use PhpParser\Node;
use PHPStan\Analyser\Scope;
use PHPStan\Node\FileNode;
use PHPStan\Rules\Rule;
use PHPStan\Rules\RuleError;
use PHPStan\Rules\RuleErrorBuilder;

/** @implements Rule<FileNode> */
class RequireDottedStructure implements Rule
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

        if (preg_match('/^(?:general\.php|(?:app|lib)(?:-[a-z0-9]+)*\.laravel|rules\.phpstan)\.[a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*\.p[0-9]+\.php$/D', $path) === 1) {
            return [];
        }

        return [
            RuleErrorBuilder::message('Place PHPStan rule files directly in rules/ and use scope.domain.subject.action.p<number>.php with lowercase kebab-case segments. Start with general.php, app.laravel, lib.laravel, an exact project name followed by .laravel, or rules.phpstan.')
                ->identifier('workspace.phpstan.filenames.requireDottedStructure')
                ->line(1)
                ->build(),
        ];
    }
}
