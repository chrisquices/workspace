<?php

namespace App\Http\Resources\OpenCode;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class FileDiffResource extends JsonResource
{

    /**
     * @return array{path: string, status: string, additions: int, deletions: int, before: ?string, after: ?string, notice: ?string}
     */
    public function toArray(Request $request): array
    {
        $file = $this->resource;
        $contents = $this->contents($file['patch']);

        $path = $file['file'];
        $status = $file['status'];
        $additions = (int) ($file['additions'] ?? 0);
        $deletions = (int) ($file['deletions'] ?? 0);
        $before = $contents['before'] ?? null;
        $after = $contents['after'] ?? null;
        $notice = $contents === null ? 'No text preview is available for this file.' : null;

        return [
            'path' => $path,
            'status' => $status,
            'additions' => $additions,
            'deletions' => $deletions,
            'before' => $before,
            'after' => $after,
            'notice' => $notice,
        ];
    }

    /**
     * @return array{before: string, after: string}|null
     */
    private function contents(string $patch): ?array
    {
        if (preg_match('/^(Binary files |GIT binary patch)/m', $patch)) {
            return null;
        }

        $before = [];
        $after = [];
        $oldRemaining = 0;
        $newRemaining = 0;
        $hasHunk = false;
        $previous = null;

        foreach (explode("\n", $patch) as $line) {
            if (preg_match('/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/', $line, $hunk, PREG_UNMATCHED_AS_NULL)) {
                if ($oldRemaining !== 0 || $newRemaining !== 0) {
                    return null;
                }

                $oldRemaining = (int) ($hunk[2] ?? 1);
                $newRemaining = (int) ($hunk[4] ?? 1);

                // Refuse patches with missing context rather than showing incomplete files.
                if ((int) $hunk[1] !== count($before) + ($oldRemaining > 0 ? 1 : 0)
                    || (int) $hunk[3] !== count($after) + ($newRemaining > 0 ? 1 : 0)) {
                    return null;
                }

                $hasHunk = true;
                $previous = null;

                continue;
            }

            if (str_starts_with($line, '\\ No newline at end of file')) {
                if ($previous === ' ' || $previous === '-') {
                    $index = array_key_last($before);

                    if ($index === null) {
                        return null;
                    }

                    $before[$index] = substr($before[$index], 0, -1);
                }
                if ($previous === ' ' || $previous === '+') {
                    $index = array_key_last($after);

                    if ($index === null) {
                        return null;
                    }

                    $after[$index] = substr($after[$index], 0, -1);
                }
                $previous = null;

                continue;
            }

            if (! $hasHunk || ($oldRemaining === 0 && $newRemaining === 0)) {
                continue;
            }

            $prefix = $line[0] ?? '';

            if (! in_array($prefix, [' ', '-', '+'], true)) {
                return null;
            }

            $text = substr($line, 1)."\n";

            if ($prefix === ' ' || $prefix === '-') {
                $before[] = $text;
                $oldRemaining--;
            }
            if ($prefix === ' ' || $prefix === '+') {
                $after[] = $text;
                $newRemaining--;
            }

            if ($oldRemaining < 0 || $newRemaining < 0) {
                return null;
            }

            $previous = $prefix;
        }

        if (! $hasHunk || $oldRemaining !== 0 || $newRemaining !== 0) {
            return null;
        }

        $before = implode('', $before);
        $after = implode('', $after);

        return [
            'before' => $before,
            'after' => $after,
        ];
    }
}
