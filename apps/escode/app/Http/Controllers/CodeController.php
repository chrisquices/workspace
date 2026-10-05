<?php

namespace App\Http\Controllers;

use App\Http\Requests\Code\ChangeFileCodeRequest;
use App\Http\Requests\Code\ChangesCodeRequest;
use App\Http\Requests\Code\EditMessageCodeRequest;
use App\Http\Requests\Code\IndexCodeRequest;
use App\Http\Requests\Code\RenameConversationCodeRequest;
use App\Http\Requests\Code\RetryMessageCodeRequest;
use App\Http\Requests\Code\SendMessageCodeRequest;
use App\Http\Resources\OpenCode\ConversationResource;
use App\Http\Resources\OpenCode\FileDiffResource;
use App\Http\Resources\OpenCode\ProjectResource;
use App\Http\Resources\PreferredModelResource;
use App\Services\CodeService;
use App\Services\EditorService;
use App\Services\GitService;
use App\Services\SettingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use InvalidArgumentException;
use JsonException;
use RuntimeException;

class CodeController extends Controller
{
    public function __construct(private readonly CodeService $codeService, private readonly GitService $gitService) {}

    public function index(IndexCodeRequest $request, ?string $conversationId = null): InertiaResponse
    {
        $conversationId = $request->validated(key: 'conversationId');

        $projects = function () {
            $projectsRaw = $this->codeService->getProjects();

            return ProjectResource::collection(resource: $projectsRaw)->resolve();
        };

        $preferredModels = function () {
            $preferredModelsRaw = $this->codeService->getPreferredModels();

            return PreferredModelResource::collection(resource: $preferredModelsRaw)->resolve();
        };
        $conversation = function () use ($request, $conversationId) {
            if ($conversationId) {
                $cursor = $request->validated(key: 'cursor');
                $limit = $request->validated(key: 'limit') ?? 50;

                return ConversationResource::make(resource: $this->codeService->getConversation(conversationId: $conversationId, cursor: $cursor, limit: $limit));
            }

            return null;
        };
        $activeProjectId = function () use ($conversationId) {
            if ($conversationId) {
                $conversationMetadataRaw = $this->codeService->getConversationMetadata(conversationId: $conversationId);

                return $conversationMetadataRaw['projectID'];
            }

            return null;
        };
        $activeConversationId = $conversationId;

        return Inertia::render(component: 'code/Index', props: [
            'projects' => $projects,
            'preferredModels' => $preferredModels,
            'conversation' => $conversation,
            'activeProjectId' => $activeProjectId,
            'activeConversationId' => $activeConversationId,
        ]);
    }

    public function sendMessage(SendMessageCodeRequest $request, ?string $conversationId = null): RedirectResponse
    {
        $conversationId = $request->validated(key: 'conversationId');

        $data = $request->validated();

        $pendingConversationKey = null;

        try {
            if ($conversationId === null) {
                $project = collect($this->codeService->getProjects())->firstWhere(key: 'id', operator: $data['projectId']);

                if (! is_string($project['canonical'] ?? null) || $project['canonical'] === '') {
                    throw ValidationException::withMessages(messages: [
                        'projectId' => 'Select an available project.',
                    ]);
                }

                // Reuse the conversation if sending its first message previously failed.
                $pendingConversationKey = 'code.pending.'.hash('sha256', $data['projectId'].':'.$data['id']);
                $conversationId = $request->session()->get(key: $pendingConversationKey);

                if ($conversationId === null) {
                    $conversationId = $this->codeService->newConversation(directory: $project['canonical'])['data']['id'];
                    $request->session()->put(key: $pendingConversationKey, value: $conversationId);
                }
            }

            $this->codeService->sendMessage(conversationId: $conversationId, id: $data['id'], text: $data['text'] ?? '', model: $data['model'], files: $data['files'] ?? []);
        } catch (RuntimeException|JsonException $exception) {
            report($exception);

            return back()->withErrors(provider: [
                'text' => 'Unable to send your message. Please try again.',
            ]);
        }

        if ($pendingConversationKey !== null) {
            $request->session()->forget(keys: $pendingConversationKey);
        }

        return to_route('code.index', [
            'conversationId' => $conversationId,
        ]);
    }

    public function renameConversation(RenameConversationCodeRequest $request, string $conversationId): RedirectResponse
    {
        $conversationId = $request->validated(key: 'conversationId');

        try {
            $this->codeService->renameConversation(conversationId: $conversationId, title: $request->validated(key: 'title'));
        } catch (RuntimeException|JsonException $exception) {
            report($exception);

            return back()->withErrors(provider: [
                'title' => 'Unable to rename the conversation. Please try again.',
            ]);
        }

        return back();
    }

    public function retryMessage(RetryMessageCodeRequest $request, string $conversationId, string $messageId): RedirectResponse
    {
        $conversationId = $request->validated(key: 'conversationId');
        $messageId = $request->validated(key: 'messageId');

        $data = $request->validated();

        try {
            $this->codeService->retryMessage(conversationId: $conversationId, messageId: $messageId, id: $data['id']);
        } catch (RuntimeException $exception) {
            report($exception);

            return back()->withErrors(provider: [
                'id' => 'Unable to retry your message. Please try again.',
            ]);
        }

        return to_route('code.index', [
            'conversationId' => $conversationId,
        ]);
    }

    public function editMessage(EditMessageCodeRequest $request, string $conversationId, string $messageId): RedirectResponse
    {
        $conversationId = $request->validated(key: 'conversationId');
        $messageId = $request->validated(key: 'messageId');

        $data = $request->validated();

        try {
            $this->codeService->editMessage(conversationId: $conversationId, messageId: $messageId, id: $data['id'], text: $data['text'] ?? '', model: $data['model'], files: $data['files'] ?? []);
        } catch (RuntimeException $exception) {
            report($exception);

            return back()->withErrors(provider: [
                'text' => 'Unable to edit your message. Only the latest message can be edited while the agent is idle.',
            ]);
        }

        return to_route('code.index', [
            'conversationId' => $conversationId,
        ]);
    }

    public function changes(ChangesCodeRequest $request, string $conversationId): JsonResponse
    {
        $conversationId = $request->validated(key: 'conversationId');

        try {
            $changes = $this->gitService->changes(directory: $this->projectDirectory(conversationId: $conversationId));

            return response()->json(data: [
                'data' => [
                    'unstaged' => FileDiffResource::collection(resource: $changes['unstaged'])->resolve(request: $request),
                    'staged' => FileDiffResource::collection(resource: $changes['staged'])->resolve(request: $request),
                ],
            ]);
        } catch (RuntimeException|JsonException $exception) {
            report($exception);

            return response()->json(data: [
                'message' => 'Unable to load the project’s Git changes. Please try again.',
            ], status: 502);
        }
    }

    public function stageFile(ChangeFileCodeRequest $request, string $conversationId): JsonResponse|Response
    {
        $conversationId = $request->validated(key: 'conversationId');

        try {
            $this->gitService->stageFile(directory: $this->projectDirectory(conversationId: $conversationId), path: $request->validated(key: 'path'));
        } catch (InvalidArgumentException $exception) {
            return response()->json(data: [
                'message' => $exception->getMessage(),
            ], status: 409);
        } catch (RuntimeException|JsonException $exception) {
            report($exception);

            return response()->json(data: [
                'message' => 'Unable to stage this file. Please try again.',
            ], status: 502);
        }

        return response()->noContent();
    }

    public function unstageFile(ChangeFileCodeRequest $request, string $conversationId): JsonResponse|Response
    {
        $conversationId = $request->validated(key: 'conversationId');

        try {
            $this->gitService->unstageFile(directory: $this->projectDirectory(conversationId: $conversationId), path: $request->validated(key: 'path'));
        } catch (InvalidArgumentException $exception) {
            return response()->json(data: [
                'message' => $exception->getMessage(),
            ], status: 409);
        } catch (RuntimeException|JsonException $exception) {
            report($exception);

            return response()->json(data: [
                'message' => 'Unable to unstage this file. Please try again.',
            ], status: 502);
        }

        return response()->noContent();
    }

    public function openEditor(ChangeFileCodeRequest $request, string $conversationId, SettingService $settingService, EditorService $editorService): JsonResponse|Response
    {
        $conversationId = $request->validated(key: 'conversationId');

        $editor = $settingService->getEditor();

        if (! $editor) {
            return response()->json(data: [
                'message' => 'Choose an editor in Settings before opening a file.',
            ], status: 409);
        }

        try {
            $root = $this->gitService->root(directory: $this->projectDirectory(conversationId: $conversationId));
            $editorService->open(editor: $editor, directory: $root, path: $request->validated(key: 'path'));
        } catch (InvalidArgumentException $exception) {
            return response()->json(data: [
                'message' => $exception->getMessage(),
            ], status: 422);
        } catch (RuntimeException|JsonException $exception) {
            report($exception);

            return response()->json(data: [
                'message' => 'Unable to open the editor. Check that it is installed and the project is available.',
            ], status: 502);
        }

        return response()->noContent();
    }

    private function projectDirectory(string $conversationId): string
    {

        // The conversation identifies the checkout; its history does not determine the changes.
        $conversationRaw = $this->codeService->getConversationMetadata(conversationId: $conversationId);
        $directory = $conversationRaw['location']['directory'] ?? null;

        if (! is_string($directory) || $directory === '') {
            throw new RuntimeException('The project directory is unavailable.');
        }

        return $directory;
    }
}
