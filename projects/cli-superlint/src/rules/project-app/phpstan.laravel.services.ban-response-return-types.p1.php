<?php

namespace Workspace\PHPStan\Services;

use PhpParser\Node;
use PhpParser\Node\IntersectionType;
use PhpParser\Node\Name;
use PhpParser\Node\NullableType;
use PhpParser\Node\Stmt\ClassMethod;
use PhpParser\Node\UnionType;
use PHPStan\Analyser\Scope;
use PHPStan\Rules\Rule;
use PHPStan\Rules\RuleError;

/** @implements Rule<ClassMethod> */
class NoResponseReturnTypes implements Rule
{
    public function getNodeType(): string
    {
        return ClassMethod::class;
    }

    /** @return list<RuleError> */
    public function processNode(Node $node, Scope $scope): array
    {
        // Declarations also cover abstract methods and interfaces without a body.
        if ($node->returnType === null || ! ServiceResponse::appliesTo($scope)) {
            return [];
        }

        $errors = [];

        foreach (ServiceResponse::cases() as $response) {
            if ($this->containsResponse($node->returnType, $scope, $response)) {
                $errors[] = $response->error($node->returnType->getStartLine(), __FILE__);
            }
        }

        return $errors;
    }

    private function containsResponse(Node $type, Scope $scope, ServiceResponse $response): bool
    {
        if ($type instanceof NullableType) {
            return $this->containsResponse($type->type, $scope, $response);
        }

        if ($type instanceof UnionType || $type instanceof IntersectionType) {
            foreach ($type->types as $member) {
                if ($this->containsResponse($member, $scope, $response)) {
                    return true;
                }
            }

            return false;
        }

        return $type instanceof Name && $response->matches($scope->resolveTypeByName($type));
    }
}
