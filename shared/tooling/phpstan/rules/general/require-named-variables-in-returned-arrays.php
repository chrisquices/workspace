<?php

namespace Workspace\PHPStan\General;

use PhpParser\Node;
use PHPStan\Analyser\Scope;
use PHPStan\Rules\Rule;
use PHPStan\Rules\RuleError;
use PHPStan\Rules\RuleErrorBuilder;

/** @implements Rule<Node> */
class RequireNamedVariablesInReturnedArrays implements Rule
{
    public function getNodeType(): string
    {
        return Node::class;
    }

    /** @return list<RuleError> */
    public function processNode(Node $node, Scope $scope): array
    {
        if (! $node instanceof Node\Stmt\Return_ || ! $node->expr instanceof Node\Expr\Array_) {
            return [];
        }

        $errors = [];

        foreach ($node->expr->items as $item) {
            if ($item->unpack || $item->key === null) {
                continue;
            }

            $keyType = $scope->getType($item->key);
            $keyName = (count($keyType->getConstantStrings()) === 1 && $keyType->isConstantScalarValue()->yes()) ? $keyType->getConstantStrings()[0]->getValue() : null;
            // Numeric, dynamic, and non-identifier keys still require a variable,
            // but cannot prescribe a matching PHP variable name.
            $variableName = $keyName !== null && preg_match('/^[a-zA-Z_\x80-\xff][a-zA-Z0-9_\x80-\xff]*$/D', $keyName) === 1 ? $keyName : null;

            if ($item->value instanceof Node\Expr\Variable
                && is_string($item->value->name)
                && ($variableName === null || $item->value->name === $variableName)) {
                continue;
            }

            $message = $variableName !== null
                ? "Returned array key \"{$keyName}\" must use the matching local variable \${$variableName}. Assign or rename the value to \${$variableName} before returning the array."
                : 'Explicitly keyed values in returned arrays must be plain named variables. Assign this value to a variable before returning the array.';

            $errors[] = RuleErrorBuilder::message($message)
                ->identifier('workspace.general.requireNamedVariablesInReturnedArrays')
                ->line($item->value->getStartLine())
                ->build();
        }

        return $errors;
    }
}
