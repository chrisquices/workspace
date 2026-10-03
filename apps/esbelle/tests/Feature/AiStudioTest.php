<?php

use Database\Factories\UserFactory;
use Illuminate\Http\Client\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia;

function aiStudioWorkflow(): UploadedFile
{
    return UploadedFile::fake()->createWithContent('edit.json', json_encode([
        '1' => ['class_type' => 'CLIPTextEncode', 'inputs' => ['text' => 'Original prompt', 'clip' => ['7', 0]], '_meta' => ['title' => 'Edit instructions']],
        '2' => ['class_type' => 'LoadImage', 'inputs' => ['image' => 'previous-input.png'], '_meta' => ['title' => 'Source image']],
        '3' => ['class_type' => 'CLIPTextEncode', 'inputs' => ['text' => 'Keep this negative prompt', 'clip' => ['7', 0]]],
        '4' => ['class_type' => 'LoadImage', 'inputs' => ['image' => 'previous-reference.png']],
        '5' => ['class_type' => 'SaveImage', 'inputs' => ['images' => ['6', 0], 'filename_prefix' => 'ComfyUI']],
        '6' => ['class_type' => 'ImageBatch', 'inputs' => ['image1' => ['2', 0], 'image2' => ['4', 0]]],
        '7' => ['class_type' => 'ExampleLoader', 'inputs' => (object) []],
    ], JSON_THROW_ON_ERROR));
}

function aiStudioEdit(): array
{
    return [
        'workflow' => aiStudioWorkflow(),
        'prompt' => 'Make the background blue',
        'prompt_input' => '0',
        'images' => [UploadedFile::fake()->image('source.png'), UploadedFile::fake()->image('reference.png')],
        'submission_id' => (string) Str::uuid(),
    ];
}

beforeEach(function () {
    config()->set('inertia.ssr.enabled', false);
    config()->set('services.comfyui.api_key', 'test-comfy-key');
    config()->set('services.comfyui.base_url', 'https://comfy.example');
    Http::preventStrayRequests();
});

test('AI Studio requires authentication', function () {
    $this->postJson(route('ai-studio.workflow'))->assertUnauthorized();
    $this->postJson(route('ai-studio.generate'))->assertUnauthorized();
    $this->getJson(route('ai-studio.show', Str::uuid()))->assertUnauthorized();
    Http::assertNothingSent();
});

test('AI Studio renders the form limits without exposing the API key', function () {
    $this->withoutVite()->actingAs(UserFactory::new()->create())
        ->get(route('ai-studio.index'))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('ai-studio/Index')
            ->where('limits.maxImages', 8)
            ->where('limits.maxImageSize', 10485760))
        ->assertDontSee('test-comfy-key');
});

test('selecting a workflow discovers its local inputs without contacting ComfyUI', function () {
    $this->actingAs(UserFactory::new()->create())
        ->post(route('ai-studio.workflow'), ['workflow' => aiStudioWorkflow()], ['Accept' => 'application/json'])
        ->assertOk()
        ->assertJsonCount(2, 'promptInputs')
        ->assertJsonPath('promptInputs.0.nodeId', '1')
        ->assertJsonPath('promptInputs.0.text', 'Original prompt')
        ->assertJsonCount(2, 'imageInputs')
        ->assertJsonPath('imageInputs.0.nodeId', '2')
        ->assertJsonPath('imageInputs.1.nodeId', '4');

    Http::assertNothingSent();
});

test('invalid or unsupported workflows are rejected before contacting ComfyUI', function (string $contents) {
    $this->actingAs(UserFactory::new()->create())
        ->post(route('ai-studio.workflow'), [
            'workflow' => UploadedFile::fake()->createWithContent('workflow.json', $contents),
        ], ['Accept' => 'application/json'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('workflow');

    Http::assertNothingSent();
})->with([
    'malformed JSON' => '{',
    'empty graph' => '{}',
    'regular ComfyUI save' => '{"nodes":[],"links":[],"last_node_id":1}',
    'not a graph object' => '[]',
    'no image input' => '{"1":{"class_type":"CLIPTextEncode","inputs":{"text":"hello"}}}',
    'no prompt input' => '{"1":{"class_type":"LoadImage","inputs":{"image":"old.png"}}}',
]);

test('each edit uploads fresh assets and submits the selected graph with only the chosen prompt replaced', function () {
    $user = UserFactory::new()->create();
    $assets = array_map(fn () => (string) Str::uuid(), range(1, 4));
    $jobs = [(string) Str::uuid(), (string) Str::uuid()];
    $assetResponses = Http::sequence();

    foreach ($assets as $asset) {
        $assetResponses->push(['id' => $asset], 201);
    }

    Http::fake([
        'https://comfy.example/api/v2/assets' => $assetResponses,
        'https://comfy.example/api/v2/jobs' => Http::sequence()->push(['id' => $jobs[0], 'status' => 'queued'], 201)->push(['id' => $jobs[1], 'status' => 'queued'], 201),
    ]);

    $data = aiStudioEdit();

    foreach ($jobs as $index => $job) {
        $data['submission_id'] = (string) Str::uuid();

        $this->actingAs($user)->post(route('ai-studio.generate'), $data, ['Accept' => 'application/json'])
            ->assertAccepted()->assertExactJson(['id' => $job]);

        Http::assertSent(function (Request $request) use ($data, $assets, $index) {
            if ($request->url() !== 'https://comfy.example/api/v2/jobs') {
                return false;
            }

            $workflow = json_decode($request->body(), true)['workflow'];

            return $request->hasHeader('Authorization', 'Bearer test-comfy-key')
                && $request->hasHeader('Idempotency-Key', $data['submission_id'])
                && $workflow['1']['inputs']['text'] === $data['prompt']
                && $workflow['3']['inputs']['text'] === 'Keep this negative prompt'
                && $workflow['2']['inputs']['image'] === ['__type' => 'core/ASSET', 'info' => ['id' => $assets[$index * 2]]]
                && $workflow['4']['inputs']['image'] === ['__type' => 'core/ASSET', 'info' => ['id' => $assets[$index * 2 + 1]]]
                && $workflow['5']['inputs']['images'] === ['6', 0]
                && str_contains($request->body(), '"inputs":{}')
                && $request['extra_data']['api_key_comfy_org'] === 'test-comfy-key';
        });
    }

    Http::assertSent(fn (Request $request) => $request->url() === 'https://comfy.example/api/v2/assets'
        && $request->isMultipart()
        && $request->hasHeader('Authorization', 'Bearer test-comfy-key')
        && collect($request->data())->firstWhere('name', 'content_type')['contents'] === 'image/png');
    Http::assertSentCount(6);
});

test('missing prompt selections and mismatched images cannot start an edit', function () {
    $data = aiStudioEdit();
    $data['prompt_input'] = 99;

    $this->actingAs(UserFactory::new()->create())
        ->post(route('ai-studio.generate'), $data, ['Accept' => 'application/json'])
        ->assertUnprocessable()->assertJsonValidationErrors('prompt_input');

    $data['prompt_input'] = 0;
    array_pop($data['images']);

    $this->post(route('ai-studio.generate'), $data, ['Accept' => 'application/json'])
        ->assertUnprocessable()->assertJsonValidationErrors('images');

    Http::assertNothingSent();
});

test('non-images and empty prompts are rejected', function () {
    $data = aiStudioEdit();
    $data['prompt'] = '   ';
    $data['images'][0] = UploadedFile::fake()->createWithContent('image.png', 'This is not an image.')->mimeType('text/plain');

    $this->actingAs(UserFactory::new()->create())
        ->post(route('ai-studio.generate'), $data, ['Accept' => 'application/json'])
        ->assertUnprocessable()->assertJsonValidationErrors(['prompt', 'images.0']);

    Http::assertNothingSent();
});

test('the API key must be configured before uploading', function () {
    config()->set('services.comfyui.api_key', '');

    $this->actingAs(UserFactory::new()->create())
        ->post(route('ai-studio.generate'), aiStudioEdit(), ['Accept' => 'application/json'])
        ->assertUnprocessable()->assertJsonValidationErrors('generation');

    Http::assertNothingSent();
});

test('a failed image upload does not submit the job', function () {
    Http::fake(['https://comfy.example/api/v2/assets' => Http::response([], 503)]);

    $this->actingAs(UserFactory::new()->create())
        ->post(route('ai-studio.generate'), aiStudioEdit(), ['Accept' => 'application/json'])
        ->assertUnprocessable()->assertJsonValidationErrors('images');

    Http::assertSentCount(1);
});

test('an uncertain job submission is never retried automatically', function () {
    $attempts = 0;
    Http::fake(function (Request $request) use (&$attempts) {
        if ($request->url() === 'https://comfy.example/api/v2/assets') {
            return Http::response(['id' => (string) Str::uuid()], 201);
        }

        $attempts++;

        return Http::failedConnection();
    });

    $this->actingAs(UserFactory::new()->create())
        ->post(route('ai-studio.generate'), aiStudioEdit(), ['Accept' => 'application/json'])
        ->assertUnprocessable()
        ->assertJsonPath('errors.generation.0', 'The submission could not be confirmed. Check Comfy Cloud before starting another edit.');

    expect($attempts)->toBe(1);
});

test('users cannot read jobs created by another user', function () {
    $owner = UserFactory::new()->create();
    $job = (string) Str::uuid();
    Cache::put('ai-studio:'.$owner->id.':'.$job, true, now()->addDay());

    $this->actingAs(UserFactory::new()->create())->getJson(route('ai-studio.show', $job))->assertNotFound();
    Http::assertNothingSent();
});

test('polling reports execution and failure states without fetching assets', function (string $status, bool $hasError) {
    $user = UserFactory::new()->create();
    $job = (string) Str::uuid();
    Cache::put('ai-studio:'.$user->id.':'.$job, true, now()->addDay());
    Http::fake(['https://comfy.example/api/v2/jobs/'.$job => Http::response([
        'id' => $job,
        'status' => $status,
        'progress' => ['value' => 0.25],
        'outputs' => [],
        'error' => ['message' => 'Internal diagnostic', 'traceback' => ['Private trace']],
    ])]);

    $response = $this->actingAs($user)->getJson(route('ai-studio.show', $job))
        ->assertOk()->assertJsonPath('status', $status)->assertJsonPath('progress', 0.25)
        ->assertJsonPath('images', [])->assertDontSee('Private trace');

    expect($response->json('error') !== null)->toBe($hasError);
    Http::assertSentCount(1);
})->with([
    ['queued', false], ['running', false], ['canceling', false],
    ['failed', true], ['canceled', true], ['expired', true], ['succeeded', true],
]);

test('a completed edit resolves only its new output images to browser URLs', function () {
    $user = UserFactory::new()->create();
    $job = (string) Str::uuid();
    $output = (string) Str::uuid();
    Cache::put('ai-studio:'.$user->id.':'.$job, true, now()->addDay());
    Http::fake([
        'https://comfy.example/api/v2/jobs/'.$job => Http::response([
            'id' => $job, 'status' => 'succeeded', 'progress' => ['value' => 1],
            'outputs' => [['id' => $output, 'type' => 'image', 'url' => 'https://comfy.example/api/v2/assets/'.$output.'/content']],
        ]),
        'https://comfy.example/api/v2/assets/'.$output => Http::response(['id' => $output, 'url' => 'https://results.example/new-image.png?signature=example']),
    ]);

    $this->actingAs($user)->getJson(route('ai-studio.show', $job))
        ->assertOk()->assertJsonPath('images.0.url', 'https://results.example/new-image.png?signature=example')
        ->assertJsonPath('error', null)->assertDontSee('test-comfy-key');

    Http::assertSentCount(2);
});
