<?php

namespace App\Integrations;

use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Process;
use RuntimeException;
use Symfony\Component\Process\ExecutableFinder;
use UnexpectedValueException;

class OpenCodeIntegration
{

    /**
     * @return array{data: list<array<string, mixed>>}
     */
    public function getModels(): array
    {
        $output = $this->run(['get', '/api/model']);

        $response = json_decode($output, true, flags: JSON_THROW_ON_ERROR);

        if (! is_array($response) || ! is_array($response['data'] ?? null) || ! array_is_list($response['data'])) {
            throw new UnexpectedValueException('OpenCode returned an invalid models response.');
        }

        return $response;
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function getProjects(): array
    {
        $output = $this->run(['get', '/api/project']);

        $response = json_decode($output, true, flags: JSON_THROW_ON_ERROR);

        if (! is_array($response) || ! array_is_list($response)) {
            throw new UnexpectedValueException('OpenCode returned an invalid projects response.');
        }

        $projects = [];

        foreach ($response as $project) {
            $project['conversations'] = [];
            $cursor = null;
            $seenCursors = [];

            do {
                $page = $this->getConversations(cursor: $cursor, projectId: $project['id'], limit: 10);
                $project['conversations'] = array_merge($project['conversations'], $page['data']);
                $cursor = $page['cursor']['next'] ?? null;

                if ($cursor !== null) {
                    if (! is_string($cursor) || $cursor === '' || isset($seenCursors[$cursor])) {
                        throw new UnexpectedValueException('OpenCode returned an invalid conversations cursor.');
                    }

                    $seenCursors[$cursor] = true;
                }
            } while ($cursor !== null);

            $projects[] = $project;
        }

        return $projects;
    }

    /**
     * @return array{data: array<array-key, array<string, mixed>>, cursor?: array{next?: mixed, previous?: mixed}|null}
     */
    public function getConversations(?string $cursor = null, ?string $projectId = null, ?int $limit = null): array
    {
        $query = http_build_query([
            'parentID' => 'null',
            'project' => $projectId,
            'cursor' => $cursor,
            'limit' => $limit,
            'order' => $cursor === null ? 'desc' : null,
        ], '', '&', PHP_QUERY_RFC3986);

        $output = $this->run(['get', '/api/session?'.$query]);

        $response = json_decode($output, true, flags: JSON_THROW_ON_ERROR);

        if (! is_array($response) || ! isset($response['data']) || ! is_array($response['data'])) {
            throw new UnexpectedValueException('OpenCode returned an invalid conversations response.');
        }

        return $response;
    }

    /**
     * @return array<string, mixed>
     */
    public function getConversationMetadata(string $conversationId): array
    {
        $output = $this->run(['get', '/api/session/'.rawurlencode($conversationId)]);

        $response = json_decode($output, true, flags: JSON_THROW_ON_ERROR);

        if (! is_array($response) || ! is_array($response['data'] ?? null) || ! is_string($response['data']['projectID'] ?? null)) {
            throw new UnexpectedValueException('OpenCode returned invalid conversation metadata.');
        }

        return $response['data'];
    }

    /**
     * @return array{data: array<array-key, array<string, mixed>>}
     */
    public function getConversation(string $conversationId, ?string $cursor = null, int $limit = 50): array
    {
        $query = http_build_query([
            'limit' => $limit,
            'cursor' => $cursor,
            'order' => $cursor === null ? 'desc' : null,
        ], '', '&', PHP_QUERY_RFC3986);

        $output = $this->run(['get', '/api/session/'.rawurlencode($conversationId).'/message?'.$query]);

        $response = json_decode($output, true, flags: JSON_THROW_ON_ERROR);

        if (! is_array($response) || ! isset($response['data']) || ! is_array($response['data'])) {
            throw new UnexpectedValueException('OpenCode returned an invalid conversation response.');
        }

        return $response;
    }

    /** @return array<string, mixed> */
    public function getMessage(string $conversationId, string $messageId): array
    {
        $path = '/api/session/'.rawurlencode($conversationId).'/message/'.rawurlencode($messageId);
        $response = json_decode($this->run(['get', $path]), true, flags: JSON_THROW_ON_ERROR);
        $message = $response['data'] ?? null;

        if (! is_array($message) || ($message['id'] ?? null) !== $messageId) {
            throw new UnexpectedValueException('OpenCode returned an invalid message response.');
        }

        return $message;
    }

    /**
     * @return list<array{file: string, patch: string, status: 'added'|'deleted'|'modified', additions?: int, deletions?: int}>
     */
    public function getProjectChanges(string $directory): array
    {

        // Compare HEAD to the working copy, including untracked files. Omit context for full-file patches.
        $query = http_build_query([
            'location' => [
                'directory' => $directory,
            ],
            'mode' => 'working',
        ], '', '&', PHP_QUERY_RFC3986);

        $response = json_decode($this->run(['get', '/api/vcs/diff?'.$query]), true, flags: JSON_THROW_ON_ERROR);

        if (! is_array($response['data'] ?? null) || ! array_is_list($response['data'])) {
            throw new UnexpectedValueException('OpenCode returned invalid project changes.');
        }

        foreach ($response['data'] as $file) {
            if (! is_array($file) || ! is_string($file['file'] ?? null) || ! is_string($file['patch'] ?? null)
                || ! in_array($file['status'] ?? null, ['added', 'deleted', 'modified'], true)) {
                throw new UnexpectedValueException('OpenCode returned an invalid file diff.');
            }
        }

        return $response['data'];
    }

    /**
     * @param  array{id: string, providerID: string, variant?: string|null}  $model
     * @param  list<array{uri: string, name: string}>  $files
     */
    public function sendMessage(string $conversationId, string $id, string $text, array $model, array $files = []): void
    {
        if (($model['variant'] ?? null) === null) {
            unset($model['variant']);
        }

        $path = '/api/session/'.rawurlencode($conversationId);

        $this->run([
            'post',
            $path.'/model',
            '--data',
            json_encode([
                'model' => $model,
            ], JSON_THROW_ON_ERROR),
        ]);
        $this->run([
            'post',
            $path.'/prompt',
            '--data',
            json_encode([
                'id' => $id,
                'text' => $text,
                'files' => $files,
            ], JSON_THROW_ON_ERROR),
        ]);
    }

    /** @return list<array{id: string, name: string, description: string}> */
    public function getAgents(): array
    {
        $response = json_decode($this->run(['get', '/api/agent']), true, flags: JSON_THROW_ON_ERROR);

        if (! is_array($response['data'] ?? null) || ! array_is_list($response['data'])) {
            throw new UnexpectedValueException('OpenCode returned invalid agents.');
        }

        $agents = [];
        foreach ($response['data'] as $agent) {
            if (($agent['hidden'] ?? false) || ($agent['mode'] ?? null) === 'subagent') {
                continue;
            }
            $agents[] = [
                'id' => $agent['id'],
                'name' => $agent['name'],
                'description' => $agent['description'] ?? '',
            ];
        }

        return $agents;
    }

    public function switchAgent(string $conversationId, string $agent): void
    {
        $this->run(['post', '/api/session/'.rawurlencode($conversationId).'/agent', '--data', json_encode([
            'agent' => $agent,
        ], JSON_THROW_ON_ERROR)]);
    }

    public function isConversationActive(string $conversationId): bool
    {
        $response = json_decode($this->run(['get', '/api/session/active']), true, flags: JSON_THROW_ON_ERROR);

        return isset($response['data'][$conversationId]);
    }

    public function interruptConversation(string $conversationId): bool
    {
        $response = json_decode($this->run(['post', '/api/session/'.rawurlencode($conversationId).'/interrupt']), true, flags: JSON_THROW_ON_ERROR);

        if (! is_array($response) || ! is_bool($response['interrupted'] ?? null)) {
            throw new UnexpectedValueException('OpenCode returned an invalid interruption response.');
        }

        return $response['interrupted'];
    }

    /** @return list<array{id: string, action: string, resources: list<string>, message: string|null}> */
    public function getPermissions(string $conversationId): array
    {
        $response = json_decode($this->run(['get', '/api/session/'.rawurlencode($conversationId).'/permission']), true, flags: JSON_THROW_ON_ERROR);

        if (! is_array($response['data'] ?? null) || ! array_is_list($response['data'])) {
            throw new UnexpectedValueException('OpenCode returned invalid permissions.');
        }

        return array_map(function (array $permission): array {
            $id = $permission['id'];
            $action = $permission['action'];
            $resources = $permission['resources'];
            $message = $permission['message'] ?? null;

            return [
                'id' => $id,
                'action' => $action,
                'resources' => $resources,
                'message' => $message,
            ];
        }, $response['data']);
    }

    /** @return list<array<string, mixed>> */
    public function getForms(string $conversationId): array
    {
        $response = json_decode($this->run(['get', '/api/session/'.rawurlencode($conversationId).'/form']), true, flags: JSON_THROW_ON_ERROR);

        if (! is_array($response['data'] ?? null) || ! array_is_list($response['data'])) {
            throw new UnexpectedValueException('OpenCode returned invalid question forms.');
        }

        return array_map(function (array $form): array {
            return Arr::only($form, ['id', 'title', 'fields']);
        }, $response['data']);
    }

    /** @param array<string, string|int|float|bool|list<string>> $answer */
    public function replyForm(string $conversationId, string $formId, array $answer): void
    {
        $this->run(['post', '/api/session/'.rawurlencode($conversationId).'/form/'.rawurlencode($formId).'/reply', '--data', json_encode([
            'answer' => $answer === [] ? new \stdClass : $answer,
        ], JSON_THROW_ON_ERROR)]);
    }

    public function cancelForm(string $conversationId, string $formId): void
    {
        $this->run(['delete', '/api/session/'.rawurlencode($conversationId).'/form/'.rawurlencode($formId)]);
    }

    public function replyPermission(string $conversationId, string $permissionId, string $decision): void
    {
        $this->run(['post', '/api/session/'.rawurlencode($conversationId).'/permission/'.rawurlencode($permissionId).'/reply', '--data', json_encode([
            'decision' => $decision,
        ], JSON_THROW_ON_ERROR)]);
    }

    public function renameConversation(string $conversationId, string $title): void
    {
        $this->run([
            'patch',
            '/api/session/'.rawurlencode($conversationId),
            '--data',
            json_encode([
                'title' => $title,
            ], JSON_THROW_ON_ERROR),
        ]);
    }

    public function retryMessage(string $conversationId, string $messageId, string $id): void
    {
        $this->replaceMessage($conversationId, $messageId, $id);
    }

    /**
     * @param  array{id: string, providerID: string, variant?: string|null}  $model
     * @param  list<array{uri: string, name: string}>  $files
     */
    public function editMessage(string $conversationId, string $messageId, string $id, string $text, array $model, array $files = []): void
    {
        $path = '/api/session/'.rawurlencode($conversationId).'/message?type=user&order=desc&limit=1';
        $response = json_decode($this->run(['get', $path]), true, flags: JSON_THROW_ON_ERROR);

        if (($response['data'][0]['id'] ?? null) !== $messageId) {
            throw new UnexpectedValueException('Only the latest user message can be edited.');
        }

        $this->replaceMessage($conversationId, $messageId, $id, $text, $model, $files);
    }

    /**
     * @param  array{id: string, providerID: string, variant?: string|null}|null  $model
     * @param  list<array{uri: string, name: string}>  $files
     */
    private function replaceMessage(string $conversationId, string $messageId, string $id, ?string $text = null, ?array $model = null, array $files = []): void
    {
        $path = '/api/session/'.rawurlencode($conversationId);
        $response = json_decode($this->run(['get', $path.'/message/'.rawurlencode($messageId)]), true, flags: JSON_THROW_ON_ERROR);
        $message = $response['data'] ?? null;

        if (! is_array($message) || ($message['type'] ?? null) !== 'user' || ! is_string($message['text'] ?? null)) {
            throw new UnexpectedValueException('Only user messages can be retried.');
        }

        $prompt = Arr::only($message, ['text', 'agents', 'metadata']);
        $prompt['id'] = $id;
        $prompt['files'] = array_map(function (array $file): array {
            $attributes = Arr::only($file, ['name', 'description', 'mention']);
            $uri = 'data:'.$file['mime'].';base64,'.$file['data'];

            return [
                ...$attributes,
                'uri' => $uri,
            ];
        }, $message['files'] ?? []);
        $prompt['skills'] = array_map(function (array $skill): array {
            return Arr::only($skill, ['id', 'mention']);
        }, $message['skills'] ?? []);

        if ($text !== null) {
            $prompt['text'] = $text;
            foreach (['files', 'agents', 'skills'] as $key) {
                foreach ($prompt[$key] ?? [] as $index => $attachment) {
                    unset($prompt[$key][$index]['mention']);
                }
            }
        }

        $prompt['files'] = [...$prompt['files'], ...$files];
        $body = json_encode($prompt, JSON_THROW_ON_ERROR);

        $this->run([
            'post',
            $path.'/revert/stage',
            '--data',
            json_encode([
                'messageID' => $messageId,
                'files' => false,
            ], JSON_THROW_ON_ERROR),
        ]);
        $this->run(['post', $path.'/revert/commit']);
        if ($model !== null) {
            if (($model['variant'] ?? null) === null) {
                unset($model['variant']);
            }
            $this->run([
                'post',
                $path.'/model',
                '--data',
                json_encode([
                    'model' => $model,
                ], JSON_THROW_ON_ERROR),
            ]);
        }
        $this->run(['post', $path.'/prompt', '--data', $body]);
    }

    /**
     * @return array{data: array{id: string}}
     */
    public function newConversation(string $directory, ?string $title = null): array
    {
        $body = [
            'location' => [
                'directory' => $directory,
            ],
        ];

        if ($title !== null) {
            $body['title'] = $title;
        }

        $output = $this->run(['post', '/api/session', '--data', json_encode($body, JSON_THROW_ON_ERROR)]);

        $response = json_decode($output, true, flags: JSON_THROW_ON_ERROR);

        if (! is_array($response) || ! is_array($response['data'] ?? null) || ! is_string($response['data']['id'] ?? null)) {
            throw new UnexpectedValueException('OpenCode returned an invalid new conversation response.');
        }

        return $response;
    }

    /**
     * @param  list<string>  $arguments
     */
    private function run(array $arguments): string
    {
        $file = tmpfile();

        if ($file === false) {
            throw new RuntimeException('Unable to create a temporary file for OpenCode output.');
        }

        try {
            $command = implode(' ', array_map('escapeshellarg', [$this->executable(), 'api', ...$arguments]));
            $path = stream_get_meta_data($file)['uri'] ?? null;

            if ($path === null) {
                throw new RuntimeException('Unable to locate the temporary file for OpenCode output.');
            }

            // A regular file avoids truncating large CLI responses through a stdout pipe.
            Process::timeout(15)->run($command.' > '.escapeshellarg($path))->throw();

            $output = stream_get_contents($file);

            if ($output === false) {
                throw new RuntimeException('Unable to read OpenCode output.');
            }

            return $output;
        } finally {
            fclose($file);
        }
    }

    private function executable(): string
    {
        $configured = config('services.opencode.binary');

        if (is_string($configured) && $configured !== '') {
            return $configured;
        }

        $home = getenv('HOME');

        if (! $home && function_exists('posix_getpwuid') && function_exists('posix_geteuid')) {
            $home = posix_getpwuid(posix_geteuid())['dir'] ?? null;
        }

        $directories = [];

        if ($home) {
            $directories = [$home.'/.opencode/bin', $home.'/.local/bin'];

            foreach ([$home.'/.nvm', $home.'/Library/Application Support/Herd/config/nvm'] as $nvm) {
                $nodeDirectories = glob($nvm.'/versions/node/*/bin', GLOB_ONLYDIR) ?: [];
                rsort($nodeDirectories, SORT_NATURAL);
                $directories = array_merge($directories, $nodeDirectories);
            }
        }

        $directories = array_merge($directories, ['/opt/homebrew/bin', '/usr/local/bin']);

        return (new ExecutableFinder)->find('opencode', null, $directories)
            ?? throw new RuntimeException('OpenCode was not found. Set OPENCODE_BINARY to the full path of the opencode executable.');
    }
}
