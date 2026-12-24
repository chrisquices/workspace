<?php

namespace Workspace\PHPStan;

use PhpParser\Node\Expr\MethodCall;
use PhpParser\Node\Expr\NullsafeMethodCall;
use PhpParser\Node\Expr\StaticCall;
use PhpParser\Node\Name;
use PHPStan\Analyser\Scope;
use PHPStan\Reflection\ClassReflection;
use PHPStan\Type\ObjectType;
use PHPStan\Type\TypeCombinator;

// PHPStan resolves these names against the project's Laravel and Inertia versions.
final class LaravelTypes
{
    public const FORM_REQUEST = 'Illuminate\\Foundation\\Http\\FormRequest';
    public const VALIDATES_REQUESTS = 'Illuminate\\Foundation\\Validation\\ValidatesRequests';
    public const VALIDATOR = 'Illuminate\\Validation\\Validator';
    public const NOTIFIABLE = 'Illuminate\\Notifications\\Notifiable';

    public const ROUTER = 'Illuminate\\Routing\\Router';
    public const ROUTE_REGISTRAR = 'Illuminate\\Routing\\RouteRegistrar';
    public const ROUTE = 'Illuminate\\Routing\\Route';
    public const PENDING_RESOURCE_REGISTRATION = 'Illuminate\\Routing\\PendingResourceRegistration';
    public const PENDING_SINGLETON_RESOURCE_REGISTRATION = 'Illuminate\\Routing\\PendingSingletonResourceRegistration';

    public const INERTIA_CONTROLLER = 'Inertia\\Controller';
    public const INERTIA_RESPONSE = 'Inertia\\Response';

    public static function isController(?ClassReflection $class): bool
    {
        return $class !== null && ($class->is('App\\Http\\Controllers\\Controller') || $class->is('Illuminate\\Routing\\Controller'));
    }

    public static function hasInertiaReceiver(StaticCall|MethodCall|NullsafeMethodCall $node, Scope $scope): bool
    {
        $receiver = $node instanceof StaticCall ? $node->class : $node->var;
        $receiverType = $receiver instanceof Name ? $scope->resolveTypeByName($receiver) : $scope->getType($receiver);

        if ($node instanceof StaticCall) {
            $receiverType = $receiverType->getObjectTypeOrClassStringObjectType();
        }

        $inertiaType = new ObjectType($node instanceof StaticCall ? 'Inertia\\Inertia' : 'Inertia\\ResponseFactory');

        return $inertiaType->isSuperTypeOf(TypeCombinator::removeNull($receiverType))->yes();
    }
}
