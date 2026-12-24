<?php

namespace Workspace\PHPStan\Services;

use Illuminate\Http\Resources\Json\JsonResource;
use PHPStan\Analyser\Scope;
use PHPStan\Rules\RuleError;
use PHPStan\Rules\RuleErrorBuilder;
use PHPStan\Type\Type;
use Symfony\Component\HttpFoundation\Response;
use Workspace\PHPStan\LaravelTypes;

enum ServiceResponse
{
    case Http;
    case Resource;

    public static function appliesTo(Scope $scope): bool
    {
        $namespace = $scope->getNamespace() ?? '';

        return $namespace === 'App\\Services' || str_starts_with($namespace, 'App\\Services\\');
    }

    public function matches(Type $type): bool
    {
        foreach ($type->getObjectClassReflections() as $class) {
            if (match ($this) {
                self::Http => $class->is(Response::class) || $class->is(LaravelTypes::INERTIA_RESPONSE),
                self::Resource => $class->is(JsonResource::class),
            }) {
                return true;
            }
        }

        return false;
    }

    public function error(int $line, string $file): RuleError
    {
        $error = match ($this) {
            self::Http => RuleErrorBuilder::message('Services must not return HTTP or Inertia responses. Return raw data and create the response in the controller or another caller.')
                ->identifier(str_replace('-', '', basename($file))),
            self::Resource => RuleErrorBuilder::message('Services must not return Laravel resources or resource collections. Return raw data and create resources in the controller or another caller.')
                ->identifier(str_replace('-', '', basename($file))),
        };

        return $error->line($line)->build();
    }
}
