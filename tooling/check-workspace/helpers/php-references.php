<?php

use Nette\Neon\Neon;
use PhpParser\Node;
use PhpParser\Node\Expr;
use PhpParser\Node\Scalar\String_;
use PhpParser\NodeFinder;
use PhpParser\ParserFactory;

require dirname(__DIR__, 3).'/vendor/autoload.php';

function firstArgument(Expr\CallLike $call): ?Expr
{
    $first = $call->getRawArgs()[0] ?? null;
    return $first instanceof Node\Arg ? $first->value : null;
}

// Recognize literal paths anchored to the file, without evaluating PHP expressions.
function localPath(Expr $value): ?string
{
    if ($value instanceof String_) {
        return $value->value;
    }
    if ($value instanceof Node\Scalar\MagicConst\Dir) {
        return '.';
    }
    if ($value instanceof Expr\FuncCall && $value->name instanceof Node\Name
        && $value->name->toString() === 'dirname' && count($value->args) === 1
        && firstArgument($value) instanceof Node\Scalar\MagicConst\Dir) {
        return '..';
    }
    if ($value instanceof Expr\BinaryOp\Concat && $value->right instanceof String_) {
        $base = localPath($value->left);
        return $base === null ? null : $base.$value->right->value;
    }
    return null;
}

/**
 * @param Node[] $nodes
 * @return array{
 *     links?: list<array{int, string, bool}>,
 *     prefixes?: list<string>,
 *     fixers?: array<string, string>,
 *     registered?: list<string>,
 *     enabled?: list<string>
 * }
 */
function inspectSource(array $nodes): array
{
    $finder = new NodeFinder;
    $facts = [];
    foreach ($finder->findInstanceOf($nodes, Expr\Include_::class) as $include) {
        $target = localPath($include->expr);
        if ($target !== null && !str_starts_with($target, '/')) {
            $facts['links'][] = [$include->getStartLine(), $target, false];
        }
    }
    foreach ($finder->findInstanceOf($nodes, Expr\FuncCall::class) as $call) {
        if (!$call->name instanceof Node\Name) {
            continue;
        }
        $argument = firstArgument($call);
        if ($call->name->getLast() === 'ruleFiles' && $argument instanceof String_) {
            $facts['prefixes'][] = $argument->value;
        }
        if ($call->name->getLast() === 'loadRules' && $argument instanceof Expr\Array_) {
            foreach ($argument->items as $item) {
                if (($path = localPath($item->value)) !== null) {
                    $facts['links'][] = [$item->getStartLine(), $path, false];
                }
            }
        }
    }
    foreach ($finder->findInstanceOf($nodes, Node\Stmt\Class_::class) as $class) {
        $statement = $class->getMethod('getName')?->stmts[0] ?? null;
        if ($class->name && $statement instanceof Node\Stmt\Return_ && $statement->expr instanceof String_) {
            $facts['fixers'][$class->name->toString()] = $statement->expr->value;
        }
    }
    foreach ($finder->findInstanceOf($nodes, Expr\MethodCall::class) as $call) {
        $argument = firstArgument($call);
        if (!$call->name instanceof Node\Identifier || !$argument instanceof Expr\Array_
            || !in_array($call->name->name, ['registerCustomFixers', 'setRules'], true)) {
            continue;
        }
        foreach ($argument->items as $item) {
            $value = $item->value;
            if ($call->name->name === 'registerCustomFixers' && $value instanceof Expr\New_ && $value->class instanceof Node\Name) {
                $facts['registered'][] = $value->class->getLast();
            }
            if ($call->name->name === 'setRules' && $item->key instanceof String_
                && ($value instanceof Expr\Array_ || ($value instanceof Expr\ConstFetch && $value->name->toLowerString() === 'true'))) {
                $facts['enabled'][] = $item->key->value;
            }
        }
    }
    return $facts;
}

$parser = (new ParserFactory)->createForNewestSupportedVersion();
$files = [];
foreach (json_decode(stream_get_contents(STDIN), true, flags: JSON_THROW_ON_ERROR) as $path) {
    try {
        if (str_ends_with($path, '.neon')) {
            $config = Neon::decodeFile($path) ?? [];
            if (!is_array($config)) {
                throw new UnexpectedValueException('Expected a NEON configuration array.');
            }
            $includes = $config['includes!'] ?? $config['includes'] ?? [];
            if (!is_array($includes)) {
                throw new UnexpectedValueException('Expected an array of NEON includes.');
            }
            $files[$path] = [];
            foreach ($includes as $include) {
                if (is_string($include) && !str_contains($include, '%')) {
                    $files[$path]['links'][] = [null, $include, false];
                }
            }
        } else {
            $source = file_get_contents($path);
            if ($source === false) {
                throw new RuntimeException("Unable to read $path.");
            }
            $files[$path] = inspectSource($parser->parse($source) ?? []);
        }
    } catch (PhpParser\Error $error) {
        $files[$path] = ['error' => $error->getRawMessage(), 'line' => $error->getStartLine()];
    } catch (Exception $error) {
        if (!str_ends_with($path, '.neon')) {
            throw $error;
        }
        $files[$path] = ['error' => $error->getMessage()];
    }
}
echo json_encode($files, JSON_THROW_ON_ERROR);
