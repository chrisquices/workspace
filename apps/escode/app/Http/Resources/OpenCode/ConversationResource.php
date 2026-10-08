<?php

namespace App\Http\Resources\OpenCode;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Http\Resources\MissingValue;
use Illuminate\Support\Arr;
use Illuminate\Support\Carbon;
use Illuminate\Support\Fluent;

/**
 * @phpstan-type Activity array{id: string, label: string, status: string, text: string, details: string}
 */
class ConversationResource extends JsonResource
{

    /**
     * @param  array<string, mixed>  $resource
     */
    public function __construct(array $resource, private readonly ?string $conversationId = null)
    {
        parent::__construct(new Fluent($resource));
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $conversation = $this->resource;

        $id = $this->whenHas('id');
        $title = $this->whenHas('title');
        $updatedAt = $this->whenHas('time', function () use ($conversation) {
            return Arr::get($conversation->time, 'updated', new MissingValue);
        });
        $outcome = $this->whenHas('outcome');
        $turns = $this->whenHas('data', function () use ($conversation) {
            return $this->turns($conversation->data);
        });
        $cursor = $this->whenHas('cursor', function () use ($conversation) {
            return $conversation->cursor === null ? null : Arr::only($conversation->cursor, ['previous', 'next']);
        });

        return [
            'id' => $id,
            'title' => $title,
            'updatedAt' => $updatedAt,
            'outcome' => $outcome,
            'turns' => $turns,
            'cursor' => $cursor,
        ];
    }

    /**
     * @param  array<array-key, array<string, mixed>>  $messages
     * @return list<array<string, mixed>>
     */
    private function turns(array $messages): array
    {
        usort($messages, function (array $left, array $right): int {
            return [$left['time']['created'], $left['id']] <=> [$right['time']['created'], $right['id']];
        });

        $turns = [];
        $group = [];

        foreach ($messages as $message) {
            if ($message['type'] === 'user' && $group !== []) {
                $turns[] = $this->turn($group, $message['time']['created']);
                $group = [];
            }

            if ($message['type'] === 'idle' && $group === []) {
                continue;
            }

            $group[] = $message;

            if ($message['type'] === 'idle') {
                $turns[] = $this->turn($group);
                $group = [];
            }
        }

        if ($group !== []) {
            $turns[] = $this->turn($group);
        }

        return $turns;
    }

    /**
     * @param  non-empty-list<array<string, mixed>>  $messages
     * @return array<string, mixed>
     */
    private function turn(array $messages, ?int $closedAt = null): array
    {
        $user = null;
        $assistant = null;
        $idle = null;
        $endedAt = $messages[0]['time']['created'];

        foreach ($messages as $message) {
            if ($message['type'] === 'user') {
                $user = $message;
            } elseif ($message['type'] === 'assistant') {
                $assistant = $message;
            } elseif ($message['type'] === 'idle') {
                $idle = $message;
            }

            $endedAt = max($endedAt, $message['time']['completed'] ?? $message['time']['created']);

            foreach ($message['content'] ?? [] as $part) {
                $endedAt = max($endedAt, $part['time']['completed'] ?? $part['time']['created'] ?? $endedAt);
            }
        }

        $status = $this->turnStatus($assistant, $idle);

        if ($status === 'running' && $closedAt !== null) {
            $status = 'stopped';
            $endedAt = $closedAt;
        }

        $result = null;

        if ($status !== 'running' && $assistant !== null && ($assistant['finish'] ?? null) !== 'tool-calls') {
            $response = $this->message($assistant);

            if (trim($response['text']) !== '' || $response['files'] !== []) {
                $result = $response;
            }
        }

        $activity = [];

        foreach ($messages as $message) {
            if (in_array($message['type'], ['user', 'idle'], true)) {
                continue;
            }

            array_push($activity, ...$this->activities($message, $result['id'] ?? null, $status));
        }

        $messageIds = array_column($messages, 'id');
        $id = $user['id'] ?? $messages[0]['id'];
        $startedAt = $messages[0]['time']['created'];
        $startedAtFormatted = Carbon::createFromTimestampMs($messages[0]['time']['created'], config('app.timezone'))->format('g:i A');
        $endedAt = $status === 'running' ? null : $endedAt;
        $endedAtFormatted = $status === 'running' ? null : Carbon::createFromTimestampMs($endedAt, config('app.timezone'))->format('g:i A');
        $user = $user === null ? null : $this->message($user);

        return [
            'id' => $id,
            'messageIds' => $messageIds,
            'status' => $status,
            'startedAt' => $startedAt,
            'startedAtFormatted' => $startedAtFormatted,
            'endedAt' => $endedAt,
            'endedAtFormatted' => $endedAtFormatted,
            'user' => $user,
            'activity' => $activity,
            'result' => $result,
        ];
    }

    /**
     * @param  array<string, mixed>|null  $assistant
     * @param  array<string, mixed>|null  $idle
     */
    private function turnStatus(?array $assistant, ?array $idle): string
    {
        $status = 'running';

        if ($assistant !== null) {
            $assistantStatus = $this->status($assistant['status'] ?? null, 'running');
            $finish = $assistant['finish'] ?? null;

            if (! empty($assistant['error']) || $finish === 'error' || $assistantStatus === 'failed') {
                $status = 'failed';
            } elseif ($assistantStatus === 'stopped' || in_array($finish, ['length', 'content-filter'], true)) {
                $status = 'stopped';
            } elseif (in_array($assistant['status'] ?? null, ['pending', 'busy', 'streaming', 'running', 'working', 'retrying'], true)) {
                $status = 'running';
            } elseif ($finish !== 'tool-calls' && ! (isset($assistant['retry']) && ! isset($assistant['time']['completed']))) {
                if ($finish === 'stop' || $assistantStatus === 'completed') {
                    $status = 'completed';
                } elseif (isset($assistant['time']['completed'])) {
                    $hasTool = false;

                    foreach ($assistant['content'] ?? [] as $part) {
                        $hasTool = $hasTool || $part['type'] === 'tool';
                    }

                    if (! $hasTool) {
                        $status = 'completed';
                    }
                }
            }
        }

        if ($idle !== null) {
            return $this->status($idle['outcome'] ?? null, $status === 'running' ? 'stopped' : $status);
        }

        return $status;
    }

    /**
     * @param  array<string, mixed>  $message
     * @return array{id: string, text: string, files: array<array-key, mixed>}
     */
    private function message(array $message): array
    {
        $text = [];

        if (isset($message['text']) && trim($message['text']) !== '') {
            $text[] = $message['text'];
        }

        foreach ($message['content'] ?? [] as $part) {
            if ($part['type'] === 'text' && trim($part['text'] ?? '') !== '') {
                $text[] = $part['text'];
            }
        }

        $id = $message['id'];
        $text = implode("\n\n", $text);
        $files = [];
        $conversationId = $this->conversationId ?? $this->resource->id;

        foreach (array_values($message['files'] ?? []) as $index => $file) {
            $files[] = [
                'name' => $file['name'] ?? null,
                'mime' => $file['mime'],
                'url' => route('agent.messages.files.show', [
                    'conversationId' => $conversationId,
                    'messageId' => $id,
                    'fileIndex' => $index,
                ], absolute: false),
            ];
        }

        return [
            'id' => $id,
            'text' => $text,
            'files' => $files,
        ];
    }

    /**
     * @param  array<string, mixed>  $message
     * @return list<Activity>
     */
    private function activities(array $message, ?string $resultId, string $turnStatus): array
    {
        if ($message['type'] !== 'assistant') {
            return [$this->contextActivity($message, $turnStatus)];
        }

        $activity = [];
        $status = $this->status($message['status'] ?? null, isset($message['time']['completed']) ? 'completed' : 'running');
        $isResult = $message['id'] === $resultId;

        if (! $isResult && trim($message['text'] ?? '') !== '') {
            $activity[] = $this->activity($message['id'].':text', 'Update', $status, $message['text'], [], $turnStatus);
        }

        $ordinals = [
            'text' => 0,
            'reasoning' => 0,
        ];
        foreach ($message['content'] ?? [] as $index => $part) {
            $kind = $part['type'];
            $id = isset($ordinals[$kind]) ? $message['id'].':'.$kind.':'.$ordinals[$kind]++ : ($part['id'] ?? $message['id'].':content:'.$index);

            if ($part['type'] === 'tool') {
                $activity[] = $this->toolActivity($id, $part, $turnStatus);
            } elseif (in_array($part['type'], ['text', 'reasoning'], true) && trim($part['text'] ?? '') !== '') {
                if ($part['type'] === 'text' && $isResult) {
                    continue;
                }

                $activity[] = $this->activity($id, $part['type'] === 'reasoning' ? 'Thinking' : 'Update', isset($part['time']['completed']) ? 'completed' : $status, $part['text'], [], $turnStatus);
            }
        }

        if (isset($message['retry'])) {
            $activity[] = $this->activity($message['id'].':retry', 'Retry', $status, $this->text($message['retry']['error']['message'] ?? ''), $this->details([
                'Attempt' => $message['retry']['attempt'] ?? null,
                'Retry at' => $message['retry']['at'] ?? null,
            ]), $turnStatus);
        }

        if (isset($message['error'])) {
            $activity[] = $this->activity($message['id'].':error', 'Error', 'failed', $this->text($message['error']['message'] ?? $message['error']), [], $turnStatus);
        }

        return $activity;
    }

    /**
     * @param  array<string, mixed>  $part
     * @return Activity
     */
    private function toolActivity(string $id, array $part, string $turnStatus): array
    {
        $state = $part['state'] ?? [];
        $status = $this->status($state['status'] ?? null, 'pending');
        $metadata = $state['metadata'] ?? [];
        $failed = $status === 'failed' || isset($state['error']) || ($metadata['error'] ?? false) === true;
        $errors = [$this->text($state['error']['message'] ?? $state['error'] ?? '')];

        foreach ($metadata['toolCalls'] ?? [] as $call) {
            if (in_array($call['status'] ?? null, ['error', 'failed'], true) || ! empty($call['error'])) {
                $failed = true;
                $errors[] = $this->text($call['error']['message'] ?? $call['error'] ?? '');
            }
        }

        $errors = array_filter($errors, function (string $error): bool {
            return trim($error) !== '';
        });
        $labels = [
            'read' => 'Read file',
            'edit' => 'Edit file',
            'write' => 'Write file',
            'apply_patch' => 'Edit files',
            'grep' => 'Search files',
            'glob' => 'Find files',
            'bash' => 'Run command',
            'shell' => 'Run command',
            'webfetch' => 'Read webpage',
            'websearch' => 'Search the web',
            'task' => 'Run agent task',
        ];
        $label = $labels[$part['name']] ?? ucfirst(str_replace(['_', '-'], ' ', $part['name']));
        $input = $state['input'] ?? null;
        $path = is_array($input) ? ($input['filePath'] ?? $input['file_path'] ?? $input['path'] ?? null) : null;

        if (is_string($path) && $path !== '') {
            $label .= ': '.basename(str_replace('\\', '/', $path));
        }

        $details = $this->details([
            'Input' => $input,
        ]);
        $outputText = [];

        foreach ($state['content'] ?? [] as $output) {
            $outputLabel = ($output['type'] ?? null) === 'file' ? ($output['name'] ?? 'File') : 'Output';
            array_push($details, ...$this->details([
                $outputLabel => $output['text'] ?? $output['uri'] ?? $output,
            ]));
            if (($output['type'] ?? null) === 'text' && trim($output['text'] ?? '') !== '') {
                $outputText[] = $output['text'];
            }
        }

        array_push($details, ...$this->details([
            'Metadata' => $state['metadata'] ?? null,
        ]));

        $text = $failed ? implode("\n\n", array_unique($errors ?: $outputText)) : '';

        return $this->activity($id, $label, $failed ? 'failed' : $status, $failed && $text === '' ? 'Tool execution failed.' : $text, $details, $turnStatus);
    }

    /**
     * @param  array<string, mixed>  $message
     * @return Activity
     */
    private function contextActivity(array $message, string $turnStatus): array
    {
        $labels = [
            'system' => 'System instructions',
            'synthetic' => 'Context added',
            'skill' => 'Skill loaded',
            'shell' => 'Run command',
            'compaction' => 'Conversation summary',
            'agent-switched' => 'Agent changed',
            'model-switched' => 'Model changed',
        ];
        $label = $message['description'] ?? $labels[$message['type']] ?? ucfirst(str_replace('-', ' ', $message['type']));
        $status = $this->status($message['status'] ?? null, 'completed');
        $text = $this->text($message['text'] ?? $message['summary'] ?? '');
        $details = $this->details([
            'Agent' => $message['agent'] ?? null,
            'Model' => $message['model'] ?? null,
            'Skill' => $message['name'] ?? $message['skill'] ?? null,
            'Command' => $message['command'] ?? null,
            'Output' => $message['output'] ?? null,
            'Exit code' => $message['exit'] ?? null,
            'Reason' => $message['reason'] ?? null,
            'Previous' => $message['previous'] ?? null,
            'Recent' => $message['recent'] ?? null,
            'Location' => $message['location'] ?? null,
            'Error' => $message['error']['message'] ?? $message['error'] ?? null,
        ]);

        if (isset($message['error']) || (isset($message['exit']) && $message['exit'] !== 0)) {
            $status = 'failed';
        }

        return $this->activity($message['id'], $label, $status, $text, $details, $turnStatus);
    }

    /**
     * @param  list<string>  $details
     * @return Activity
     */
    private function activity(string $id, string $label, string $status, string $text, array $details, string $turnStatus): array
    {
        if ($turnStatus !== 'running' && in_array($status, ['pending', 'running'], true)) {
            $status = 'stopped';
        }

        $details = implode("\n\n", $details);

        return [
            'id' => $id,
            'label' => $label,
            'status' => $status,
            'text' => $text,
            'details' => $details,
        ];
    }

    private function status(?string $status, string $fallback): string
    {
        return match ($status) {
            'pending' => 'pending',
            'busy', 'streaming', 'running', 'working', 'retrying' => 'running',
            'idle', 'completed', 'succeeded', 'success' => 'completed',
            'error', 'failed' => 'failed',
            'aborted', 'stopped', 'interrupted', 'cancelled', 'canceled' => 'stopped',
            default => $fallback,
        };
    }

    /**
     * @param  array<string, mixed>  $values
     * @return list<string>
     */
    private function details(array $values): array
    {
        $details = [];

        foreach ($values as $label => $value) {
            $text = $this->text($value);

            if (trim($text) !== '') {
                $details[] = $label.":\n".$text;
            }
        }

        return $details;
    }

    private function text(mixed $value): string
    {
        if ($value === null) {
            return '';
        }

        if (is_string($value)) {
            return $value;
        }

        $text = json_encode($value, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);

        return $text === false ? '' : $text;
    }
}
