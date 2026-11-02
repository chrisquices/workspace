<?php

namespace Workspace\PHPStan\Controllers;

use Illuminate\Routing\Controller;
use Illuminate\Support\Facades\DB;
use PhpParser\Node;
use PhpParser\Node\Expr\StaticCall;
use PhpParser\Node\Name;
use PHPStan\Analyser\Scope;
use PHPStan\Rules\Rule;
use PHPStan\Rules\RuleError;
use PHPStan\Rules\RuleErrorBuilder;
use PHPStan\Type\ObjectType;
use PHPStan\Type\TypeCombinator;

/** @implements Rule<StaticCall> */
class NoDatabaseFacade implements Rule
{
    public function getNodeType(): string
    {
        return StaticCall::class;
    }

    /**
     * @param StaticCall $node
     * @return list<RuleError>
     */
    public function processNode(Node $node, Scope $scope): array
    {
        $controller = $scope->getClassReflection();
        $namespace = $scope->getNamespace() ?? '';

        if ($controller === null || $node->isFirstClassCallable()) {
            return [];
        }

        if (! $controller->is('App\\Http\\Controllers\\Controller')
            && ! $controller->is(Controller::class)
            && $namespace !== 'App\\Http\\Controllers'
            && ! str_starts_with($namespace, 'App\\Http\\Controllers\\')) {
            return [];
        }

        $receiver = $node->class;
        $type = $receiver instanceof Name ? $scope->resolveTypeByName($receiver) : $scope->getType($receiver);
        $type = TypeCombinator::removeNull($type->getObjectTypeOrClassStringObjectType());

        if (! (new ObjectType(DB::class))->isSuperTypeOf($type)->yes()) {
            return [];
        }

        return [
            RuleErrorBuilder::message('Controllers must not call the DB facade. Move the database operation into a service.')
                ->identifier('workspace.controller.noDatabaseFacade')
                ->line($node->getStartLine())
                ->build(),
        ];
    }
}
