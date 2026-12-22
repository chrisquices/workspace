<?php

namespace Workspace\PHPStan\Pivots;

use Illuminate\Support\Str;
use PhpParser\Node;
use PHPStan\Analyser\Scope;
use PHPStan\Node\CollectedDataNode;
use PHPStan\Rules\Rule;
use PHPStan\Rules\RuleError;
use PHPStan\Rules\RuleErrorBuilder;

/**
 * @phpstan-import-type TableKeys from PivotFactCollector
 * @implements Rule<CollectedDataNode>
 */
class RequireBelongsToManyOnBothModels implements Rule
{
    public function getNodeType(): string
    {
        return CollectedDataNode::class;
    }

    /** @return list<RuleError> */
    public function processNode(Node $node, Scope $scope): array
    {
        $tables = [];
        $changed = [];
        $models = [];

        foreach ($node->get(PivotFactCollector::class) as $file => $facts) {
            foreach ($facts as $fact) {
                if (isset($fact['model'])) {
                    $model = $fact['model'];
                    $model['file'] = $file;
                    $models[$model['table']][] = $model;

                    continue;
                }

                foreach ($fact['schema'] as ['table' => $table, 'keys' => $keys]) {
                    if ($keys === null) {
                        $changed[$table] = true;
                    } else {
                        $tables[$table][] = $keys;
                    }
                }
            }
        }

        $errors = [];

        foreach ($tables as $pivot => $definitions) {
            if (count($definitions) !== 1 || isset($changed[$pivot])) {
                continue;
            }

            $endpoints = $this->pivotEndpoints($pivot, $definitions[0], $tables);

            if ($endpoints === null) {
                continue;
            }

            [$left, $right] = $endpoints;

            if (count($models[$left] ?? []) !== 1 || count($models[$right] ?? []) !== 1) {
                continue;
            }

            $leftModel = $models[$left][0];
            $rightModel = $models[$right][0];

            foreach ([[$leftModel, $rightModel], [$rightModel, $leftModel]] as [$model, $related]) {
                if (in_array($pivot, $model['relations'][strtolower($related['class'])] ?? [], true)) {
                    continue;
                }

                $errors[] = RuleErrorBuilder::message(sprintf(
                    '%s must declare a BelongsToMany relationship to %s through the %s pivot table.',
                    $model['class'],
                    $related['class'],
                    $pivot,
                ))
                    ->identifier('workspace.pivot.requireBelongsToManyOnBothModels')
                    ->file($model['file'])
                    ->line($model['line'])
                    ->build();
            }
        }

        return $errors;
    }

    /**
     * @param TableKeys $keys
     * @param array<string, list<TableKeys>> $tables
     * @return array{string, string}|null
     */
    private function pivotEndpoints(string $pivot, array $keys, array $tables): ?array
    {
        if (preg_match('/^[a-z][a-z0-9]*(?:_[a-z0-9]+)+$/D', $pivot) !== 1) {
            return null;
        }

        $pairs = [];
        $singleColumnKeys = array_filter($keys['unique'], static function (array $columns): bool {
            return count($columns) === 1;
        });

        foreach ($keys['unique'] as $columns) {
            if (count($columns) !== 2 || in_array([$columns[0]], $singleColumnKeys, true)
                || in_array([$columns[1]], $singleColumnKeys, true)) {
                continue;
            }

            $left = $keys['foreign'][$columns[0]] ?? null;
            $right = $keys['foreign'][$columns[1]] ?? null;

            if ($left !== null && $right !== null && $left !== $right) {
                $pairs[$left][$right] = $pairs[$right][$left] = true;
            }
        }

        $match = null;

        for ($split = strpos($pivot, '_'); $split !== false; $split = strpos($pivot, '_', $split + 1)) {
            $prefix = substr($pivot, 0, $split);
            $suffix = substr($pivot, $split + 1);
            $left = Str::plural($prefix);
            $right = Str::plural($suffix);

            if (! isset($pairs[$left][$right], $tables[$left], $tables[$right])
                || Str::singular($prefix) !== $prefix || Str::singular($suffix) !== $suffix) {
                continue;
            }

            if ($match !== null) {
                return null;
            }

            $match = [$left, $right];
        }

        return $match;
    }
}
