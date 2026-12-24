<?php

namespace Workspace\PHPStan\Migrations;

use Illuminate\Support\Facades\Schema;
use PhpParser\Node;
use PhpParser\Node\Expr\MethodCall;
use PhpParser\Node\Expr\StaticCall;
use PhpParser\Node\Identifier;
use PhpParser\Node\Name;
use PhpParser\NodeFinder;
use PHPStan\Analyser\Scope;
use PHPStan\Node\FileNode;
use PHPStan\Rules\Rule;
use PHPStan\Rules\RuleError;
use PHPStan\Rules\RuleErrorBuilder;

/** @implements Rule<FileNode> */
class OneTablePerMigration implements Rule
{
    public function getNodeType(): string
    {
        return FileNode::class;
    }

    /** @return list<RuleError> */
    public function processNode(Node $node, Scope $scope): array
    {
        if (! str_contains(str_replace('\\', '/', $scope->getFile()), '/database/migrations/')) {
            return [];
        }

        $creates = (new NodeFinder)->find($node->getNodes(), function (Node $candidate) use ($scope): bool {
            if ((! $candidate instanceof StaticCall && ! $candidate instanceof MethodCall)
                || ! $candidate->name instanceof Identifier
                || strcasecmp($candidate->name->toString(), 'create') !== 0
                || $candidate->isFirstClassCallable()) {
                return false;
            }

            if ($candidate instanceof MethodCall) {
                $facade = $candidate->var;

                if (! $facade instanceof StaticCall || ! $facade->name instanceof Identifier
                    || strcasecmp($facade->name->toString(), 'connection') !== 0) {
                    return false;
                }
            } else {
                $facade = $candidate;
            }

            return $facade->class instanceof Name && strcasecmp($scope->resolveName($facade->class), Schema::class) === 0;
        });

        $errors = [];

        foreach (array_slice($creates, 1) as $create) {
            $errors[] = RuleErrorBuilder::message('Each migration file may create at most one table. Move this table to its own migration.')
                ->identifier('workspace.migration.oneTablePerMigration')
                ->line($create->getStartLine())
                ->build();
        }

        return $errors;
    }
}
