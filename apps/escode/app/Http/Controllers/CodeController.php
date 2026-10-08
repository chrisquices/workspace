<?php

namespace App\Http\Controllers;

use App\Http\Requests\Code\ChangeFileCodeRequest;
use App\Http\Requests\Code\ChangesCodeRequest;
use App\Http\Requests\Code\ConversationCodeRequest;
use App\Http\Requests\Code\EditMessageCodeRequest;
use App\Http\Requests\Code\FormCodeRequest;
use App\Http\Requests\Code\MessageAttachmentCodeRequest;
use App\Http\Requests\Code\RenameConversationCodeRequest;
use App\Http\Requests\Code\ReplyFormCodeRequest;
use App\Http\Requests\Code\ReplyPermissionCodeRequest;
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

    public function index(): InertiaResponse
    {
        $projects = [];
        $preferredModels = [];
        $connectionError = null;
        $modes = $this->codeService->getModes();

        try {
            $projectsRaw = $this->codeService->getProjects();
            $projects = ProjectResource::collection(resource: $projectsRaw)->resolve();
            $preferredModelsRaw = $this->codeService->getPreferredModels();
            $preferredModels = PreferredModelResource::collection(resource: $preferredModelsRaw)->resolve();
        } catch (RuntimeException|JsonException $exception) {
            report($exception);
            $connectionError = 'Cannot connect to OpenCode. Check that it is running, then reconnect.';
        }

        return Inertia::render(component: 'code/Index', props: [
            'projects' => $projects,
            'preferredModels' => $preferredModels,
            'modes' => $modes,
            'connectionError' => $connectionError,
        ]);
    }

    public function projects(): JsonResponse
    {
        try {
            return response()->json(data: [
                'projects' => ProjectResource::collection(resource: $this->codeService->getProjects())->resolve(),
            ]);
        } catch (RuntimeException|JsonException $exception) {
            report($exception);

            return response()->json(data: [
                'message' => 'Unable to load the projects. Please try again.',
            ], status: 502);
        }
    }

    public function agents(): JsonResponse
    {
        try {
            $agentsRaw = $this->codeService->getAgents();

            return response()->json(data: [
                'agents' => $agentsRaw,
            ]);
        } catch (RuntimeException|JsonException $exception) {
            report($exception);

            return response()->json(data: [
                'message' => 'Unable to load agent choices.',
            ], status: 502);
        }
    }

    public function models(): JsonResponse
    {
        try {
            return response()->json(data: [
                'preferredModels' => PreferredModelResource::collection(resource: $this->codeService->getPreferredModels())->resolve(),
            ]);
        } catch (RuntimeException|JsonException $exception) {
            report($exception);

            return response()->json(data: [
                'message' => 'Unable to load models. Check the OpenCode connection.',
            ], status: 502);
        }
    }

    public function interruptConversation(ConversationCodeRequest $request, string $conversationId): JsonResponse
    {
        try {
            $interrupted = $this->codeService->interruptConversation(conversationId: $request->validated(key: 'conversationId'));

            return response()->json(data: [
                'interrupted' => $interrupted,
            ]);
        } catch (RuntimeException|JsonException $exception) {
            report($exception);

            return response()->json(data: [
                'message' => 'Unable to stop the agent. Please try again.',
            ], status: 502);
        }
    }

    public function requests(ConversationCodeRequest $request, string $conversationId): JsonResponse
    {
        try {
            $permissionsRaw = $this->codeService->getPermissions(conversationId: $request->validated(key: 'conversationId'));
            $formsRaw = $this->codeService->getForms(conversationId: $request->validated(key: 'conversationId'));

            return response()->json(data: [
                'permissions' => $permissionsRaw,
                'forms' => $formsRaw,
            ]);
        } catch (RuntimeException|JsonException $exception) {
            report($exception);

            return response()->json(data: [
                'message' => 'Unable to load agent requests.',
            ], status: 502);
        }
    }

    public function replyForm(ReplyFormCodeRequest $request, string $conversationId, string $formId): Response|JsonResponse
    {
        try {
            $this->codeService->replyForm(conversationId: $request->validated(key: 'conversationId'), formId: $request->validated(key: 'formId'), answer: $request->validated(key: 'answer'));

            return response()->noContent();
        } catch (RuntimeException|JsonException $exception) {
            report($exception);

            return response()->json(data: [
                'message' => 'Unable to submit these answers. Review them and try again.',
            ], status: 502);
        }
    }

    public function cancelForm(FormCodeRequest $request, string $conversationId, string $formId): Response|JsonResponse
    {
        try {
            $this->codeService->cancelForm(conversationId: $request->validated(key: 'conversationId'), formId: $request->validated(key: 'formId'));

            return response()->noContent();
        } catch (RuntimeException|JsonException $exception) {
            report($exception);

            return response()->json(data: [
                'message' => 'Unable to dismiss this question. Refresh and try again.',
            ], status: 502);
        }
    }

    public function replyPermission(ReplyPermissionCodeRequest $request, string $conversationId, string $permissionId): Response|JsonResponse
    {
        try {
            $this->codeService->replyPermission(conversationId: $request->validated(key: 'conversationId'), permissionId: $request->validated(key: 'permissionId'), decision: $request->validated(key: 'decision'));

            return response()->noContent();
        } catch (RuntimeException|JsonException $exception) {
            report($exception);

            return response()->json(data: [
                'message' => 'Unable to answer this approval. Refresh and try again.',
            ], status: 502);
        }
    }

    public function conversation(ConversationCodeRequest $request, string $conversationId): JsonResponse
    {
        $conversationId = $request->validated(key: 'conversationId');

        try {
            $conversationRaw = $this->codeService->getConversation(conversationId: $conversationId, cursor: $request->validated(key: 'cursor'), limit: $request->validated(key: 'limit') ?? 50);
            $metadataRaw = $this->codeService->getConversationMetadata(conversationId: $conversationId);

            return response()->json(data: [
                'conversation' => [
                    'data' => (new ConversationResource(resource: $conversationRaw, conversationId: $conversationId))->resolve(request: $request),
                ],
                'projectId' => $metadataRaw['projectID'],
                'conversationId' => $conversationId,
                'working' => $this->codeService->isConversationActive(conversationId: $conversationId),
                'permissions' => $this->codeService->getPermissions(conversationId: $conversationId),
                'forms' => $this->codeService->getForms(conversationId: $conversationId),
            ]);
        } catch (RuntimeException|JsonException $exception) {
            report($exception);

            return response()->json(data: [
                'message' => 'Unable to load the conversation. Please try again.',
            ], status: 502);
        }
    }

    public function messageAttachment(MessageAttachmentCodeRequest $request, string $conversationId, string $messageId, int $fileIndex): Response
    {
        $conversationId = $request->validated(key: 'conversationId');
        $messageId = $request->validated(key: 'messageId');
        $fileIndex = (int) $request->validated(key: 'fileIndex');

        try {
            $messageRaw = $this->codeService->getMessage(conversationId: $conversationId, messageId: $messageId);
        } catch (RuntimeException|JsonException $exception) {
            report($exception);
            abort(502, 'Unable to load the attachment.');
        }

        $file = $messageRaw['files'][$fileIndex] ?? null;

        if (! is_array($file) || ! is_string($file['mime'] ?? null) || ! is_string($file['data'] ?? null)) {
            abort(404);
        }

        $contents = base64_decode($file['data'], true);

        if ($contents === false) {
            abort(404);
        }

        $mime = $file['mime'];
        $inline = preg_match('/\A(?:image\/(?:png|jpeg|gif|webp|avif)|video\/(?:mp4|webm)|audio\/(?:mpeg|mp4|ogg|wav|webm))\z/', $mime) === 1;

        return response(content: $contents, headers: [
            'Content-Type' => $inline ? $mime : 'application/octet-stream',
            'Content-Disposition' => $inline ? 'inline' : 'attachment',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, max-age=86400',
        ]);
    }

    public function sendMessage(SendMessageCodeRequest $request, ?string $conversationId = null): JsonResponse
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

            if (($data['agent'] ?? null) !== null) {
                $this->codeService->switchAgent(conversationId: $conversationId, agent: $data['agent']);
            }

            $this->codeService->sendMessage(conversationId: $conversationId, id: $data['id'], text: $data['text'] ?? '', model: $data['model'], files: $data['files'] ?? []);
        } catch (RuntimeException|JsonException $exception) {
            report($exception);

            return response()->json(data: [
                'conversationId' => $conversationId,
                'message' => 'Unable to send your message. Please try again.',
                'errors' => [
                    'text' => ['Unable to send your message. Please try again.'],
                ],
            ], status: 502);
        }

        if ($pendingConversationKey !== null) {
            $request->session()->forget(keys: $pendingConversationKey);
        }

        return response()->json(data: [
            'conversationId' => $conversationId,
            'messageId' => $data['id'],
        ]);
    }

    public function renameConversation(RenameConversationCodeRequest $request, string $conversationId): JsonResponse
    {
        $conversationId = $request->validated(key: 'conversationId');

        try {
            $this->codeService->renameConversation(conversationId: $conversationId, title: $request->validated(key: 'title'));
        } catch (RuntimeException|JsonException $exception) {
            report($exception);

            throw ValidationException::withMessages(messages: [
                'title' => 'Unable to rename the conversation. Please try again.',
            ]);
        }

        return response()->json(data: [
            'conversationId' => $conversationId,
            'title' => $request->validated(key: 'title'),
        ]);
    }

    public function retryMessage(RetryMessageCodeRequest $request, string $conversationId, string $messageId): JsonResponse
    {
        $conversationId = $request->validated(key: 'conversationId');
        $messageId = $request->validated(key: 'messageId');

        $data = $request->validated();

        try {
            $this->codeService->retryMessage(conversationId: $conversationId, messageId: $messageId, id: $data['id']);
        } catch (RuntimeException|JsonException $exception) {
            report($exception);

            throw ValidationException::withMessages(messages: [
                'id' => 'Unable to retry your message. Please try again.',
            ]);
        }

        return response()->json(data: [
            'conversationId' => $conversationId,
            'messageId' => $data['id'],
        ]);
    }

    public function editMessage(EditMessageCodeRequest $request, string $conversationId, string $messageId): JsonResponse
    {
        $conversationId = $request->validated(key: 'conversationId');
        $messageId = $request->validated(key: 'messageId');

        $data = $request->validated();

        try {
            if (($data['agent'] ?? null) !== null) {
                $this->codeService->switchAgent(conversationId: $conversationId, agent: $data['agent']);
            }

            $this->codeService->editMessage(conversationId: $conversationId, messageId: $messageId, id: $data['id'], text: $data['text'] ?? '', model: $data['model'], files: $data['files'] ?? []);
        } catch (RuntimeException|JsonException $exception) {
            report($exception);

            throw ValidationException::withMessages(messages: [
                'text' => 'Unable to edit your message. Only the latest message can be edited while the agent is idle.',
            ]);
        }

        return response()->json(data: [
            'conversationId' => $conversationId,
            'messageId' => $data['id'],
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
