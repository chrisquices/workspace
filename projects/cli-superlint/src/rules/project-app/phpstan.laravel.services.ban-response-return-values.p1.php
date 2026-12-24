<?php

namespace Workspace\PHPStan\Services;

use PhpParser\Node;
use PHPStan\Analyser\Scope;
use PHPStan\Node\MethodReturnStatementsNode;
use PHPStan\Rules\Rule;
use PHPStan\Rules\RuleError;

/** @implements Rule<MethodReturnStatementsNode> */
class NoResponseReturnValues implements Rule
{
    public function getNodeType(): string
    {
        return MethodReturnStatementsNode::class;
    }

    /** @return list<RuleError> */
    public function processNode(Node $node, Scope $scope): array
    {
        if (! ServiceResponse::appliesTo($scope)) {
            return [];
        }

        $nativeType = $node->getMethodReflection()->getNativeReturnType();
        $errors = [];

        foreach (ServiceResponse::cases() as $response) {
            // The declaration rule already reports this kind of response.
            if ($response->matches($nativeType)) {
                continue;
            }

            foreach ($node->getReturnStatements() as $statement) {
                $return = $statement->getReturnNode();

                if ($return->expr !== null && $response->matches($statement->getScope()->getType($return->expr))) {
                    $errors[] = $response->error($return->getStartLine(), __FILE__);
                }
            }
        }

        return $errors;
    }
}
