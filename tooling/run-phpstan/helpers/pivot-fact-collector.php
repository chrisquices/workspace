<?php

namespace Workspace\PHPStan\Pivots;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use PhpParser\Node;
use PhpParser\Node\Expr;
use PhpParser\Node\Expr\CallLike;
use PhpParser\Node\Expr\Closure;
use PhpParser\Node\Expr\MethodCall;
use PhpParser\Node\Expr\StaticCall;
use PhpParser\Node\Expr\Variable;
use PhpParser\Node\Identifier;
use PhpParser\Node\Name;
use PhpParser\Node\Scalar\String_;
use PhpParser\Node\Stmt\Expression;
use PhpParser\Node\Stmt\Return_;
use PHPStan\Analyser\Scope;
use PHPStan\Collectors\Collector;
use PHPStan\Node\InClassNode;

/**
 * @phpstan-type Arguments array<int|string, Expr>
 * @phpstan-type TableKeys array{foreign: array<string, string>, unique: list<list<string>>}
 * @phpstan-type ModelFacts array{class: string, table: string, line: int, relations: array<string, list<string>>}
 * @phpstan-type MigrationFacts list<array{table: string, keys: TableKeys|null}>
 * @implements Collector<InClassNode, array{model: ModelFacts}|array{schema: MigrationFacts}>
 */
class PivotFactCollector implements Collector
{
    public function getNodeType(): string
    {
        return InClassNode::class;
    }

    public function processNode(Node $node, Scope $scope): ?array
    {
        $class = $node->getClassReflection();

        if ($class->isSubclassOf(Migration::class)) {
            $root = getcwd();
            $file = str_replace('\\', '/', $scope->getFile());

            if ($root !== false && str_starts_with($file, str_replace('\\', '/', $root).'/database/migrations/')) {
                $schema = $this->migration($node, $scope);

                return [
                    'schema' => $schema,
                ];
            }
        }

        if (! $class->isSubclassOf(Model::class) || $class->isAbstract() || $class->isAnonymous()
            || $class->getNativeMethod('getTable')->getDeclaringClass()->getName() !== Model::class) {
            return null;
        }

        $model = $this->model($node, $scope);

        return $model === null ? null : [
            'model' => $model,
        ];
    }

    /** @return MigrationFacts */
    private function migration(InClassNode $node, Scope $scope): array
    {
        $tables = [];

        foreach ($node->getOriginalNode()->getMethod('up')?->getStmts() ?? [] as $statement) {
            $call = $statement instanceof Expression ? $statement->expr : null;

            if (! $call instanceof StaticCall || ! $call->class instanceof Name || ! $call->name instanceof Identifier
                || strcasecmp($scope->resolveName($call->class), Schema::class) !== 0) {
                continue;
            }

            $method = strtolower($call->name->toString());
            $arguments = $this->arguments($call);
            $name = $arguments[$method === 'rename' ? 'from' : 'table'] ?? $arguments[0] ?? null;

            if ($name instanceof String_ && in_array($method, ['create', 'table', 'drop', 'dropifexists', 'rename'], true)) {
                $tables[] = [
                    'table' => $name->value,
                    'keys' => $method === 'create' ? $this->keys($arguments['callback'] ?? $arguments[1] ?? null) : null,
                ];
            }
        }

        return $tables;
    }

    /** @return TableKeys */
    private function keys(?Expr $callback): array
    {
        $foreign = [];
        $unique = [];
        $parameter = $callback instanceof Closure ? ($callback->params[0]->var ?? null) : null;

        if (! $callback instanceof Closure || ! $parameter instanceof Variable || ! is_string($parameter->name)) {
            return [
                'foreign' => $foreign,
                'unique' => $unique,
            ];
        }

        foreach ($callback->stmts as $statement) {
            $expression = $statement instanceof Expression ? $statement->expr : null;
            $chain = $this->chain($expression, $parameter->name);
            $method = array_key_first($chain);
            $arguments = $chain[$method] ?? [];
            $value = $arguments['columns'] ?? $arguments['column'] ?? $arguments[0] ?? null;
            $columns = $this->columns($value);

            if (in_array($method, ['unique', 'primary'], true)) {
                $unique[] = $columns;
            } elseif (count($columns) === 1) {
                if (array_key_exists('unique', $chain) || array_key_exists('primary', $chain)) {
                    $unique[] = $columns;
                }

                $target = $this->foreignTable($method, $columns[0], $chain);

                if ($target !== null) {
                    $foreign[$columns[0]] = $target;
                }
            }
        }

        return [
            'foreign' => $foreign,
            'unique' => $unique,
        ];
    }

    /** @param array<string, Arguments|null> $chain */
    private function foreignTable(?string $method, string $column, array $chain): ?string
    {
        if ($method === 'foreign' && isset($chain['references'], $chain['on'])) {
            $table = $chain['on']['table'] ?? $chain['on'][0] ?? null;

            return $table instanceof String_ ? $table->value : null;
        }

        if (! in_array($method, ['foreignid', 'foreignuuid', 'foreignulid'], true) || ! isset($chain['constrained'])) {
            return null;
        }

        $arguments = $chain['constrained'];
        $table = $arguments['table'] ?? $arguments[0] ?? null;
        $key = $arguments['column'] ?? $arguments[1] ?? null;

        if ($table instanceof String_) {
            return $table->value;
        }

        if (! $this->omitted($table) || (! $key instanceof String_ && ! $this->omitted($key))) {
            return null;
        }

        return Str::plural(Str::beforeLast($column, '_'.($key instanceof String_ ? $key->value : 'id')));
    }

    /** @return ModelFacts|null */
    private function model(InClassNode $node, Scope $scope): ?array
    {
        $reflection = $node->getClassReflection();
        $class = $reflection->getName();
        $table = $reflection->getNativeReflection()->getProperty('table')->getDefaultValue()
            ?? Str::snake(Str::pluralStudly(class_basename($class)));

        if (! is_string($table) || $table === '') {
            return null;
        }

        $relations = [];

        foreach ($node->getOriginalNode()->getMethods() as $method) {
            if (! $method->isPublic() || $method->isStatic()) {
                continue;
            }

            foreach ($method->getStmts() ?? [] as $statement) {
                $expression = $statement instanceof Return_ ? $statement->expr : null;
                $chain = $this->chain($expression, 'this');

                if (array_key_first($chain) !== 'belongstomany' || ! isset($chain['belongstomany'])) {
                    continue;
                }

                $arguments = $chain['belongstomany'];
                $related = $arguments['related'] ?? $arguments[0] ?? null;
                $pivot = $arguments['table'] ?? $arguments[1] ?? null;

                if ($related instanceof Expr\ClassConstFetch && $related->class instanceof Name
                    && $related->name instanceof Identifier && strcasecmp($related->name->toString(), 'class') === 0) {
                    $relatedClass = $scope->resolveName($related->class);
                } elseif ($related instanceof String_) {
                    $relatedClass = ltrim($related->value, '\\');
                } else {
                    continue;
                }

                if ($pivot instanceof String_) {
                    $relations[strtolower($relatedClass)][] = $pivot->value;
                } elseif ($this->omitted($pivot)) {
                    $segments = [Str::snake(class_basename($class)), Str::snake(class_basename($relatedClass))];
                    sort($segments);
                    $relations[strtolower($relatedClass)][] = implode('_', $segments);
                }
            }
        }

        $line = $node->getOriginalNode()->getStartLine();

        return [
            'class' => $class,
            'table' => $table,
            'line' => $line,
            'relations' => $relations,
        ];
    }

    /** @return array<string, Arguments|null> */
    private function chain(?Expr $expression, string $receiver): array
    {
        $calls = [];

        while ($expression instanceof MethodCall && $expression->name instanceof Identifier && ! $expression->isFirstClassCallable()) {
            $calls[strtolower($expression->name->toString())] = $this->arguments($expression);
            $expression = $expression->var;
        }

        return $expression instanceof Variable && $expression->name === $receiver ? array_reverse($calls, true) : [];
    }

    /** @return Arguments|null */
    private function arguments(CallLike $call): ?array
    {
        if ($call->isFirstClassCallable()) {
            return null;
        }

        $arguments = [];

        foreach ($call->getArgs() as $index => $argument) {
            if ($argument->unpack) {
                return null;
            }

            $arguments[$argument->name?->toString() ?? $index] = $argument->value;
        }

        return $arguments;
    }

    /** @return list<string> */
    private function columns(?Expr $value): array
    {
        if ($value instanceof String_) {
            return [$value->value];
        }

        $columns = [];

        foreach ($value instanceof Expr\Array_ ? $value->items : [] as $item) {
            if ($item->unpack || ! $item->value instanceof String_) {
                return [];
            }

            $columns[] = $item->value->value;
        }

        return $columns;
    }

    private function omitted(?Expr $expression): bool
    {
        return $expression === null || ($expression instanceof Expr\ConstFetch && strtolower($expression->name->toString()) === 'null');
    }
}
