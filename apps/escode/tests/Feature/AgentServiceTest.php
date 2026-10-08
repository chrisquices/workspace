<?php

use App\Models\PreferredModel;
use App\Services\AgentService;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Process\PendingProcess;
use Illuminate\Support\Facades\Process;

test('preferred models receive unmodified metadata matched by both provider and model reference', function () {
    config([
        'services.opencode.binary' => 'opencode',
    ]);
    $preferredModel = PreferredModel::create([
        'provider_id' => 'openrouter',
        'model_id' => 'openai/gpt-6-luna',
        'name' => 'Saved name',
    ]);
    $missingModel = PreferredModel::create([
        'provider_id' => 'missing-provider',
        'model_id' => 'openai/gpt-6-luna',
        'name' => 'Missing model',
    ]);
    $metadata = [
        'id' => 'openai/gpt-6-luna',
        'modelID' => 'upstream-model-id',
        'providerID' => 'openrouter',
        'name' => 'GPT-6 Luna',
        'cost' => [
            [
                'input' => 0.1,
                'output' => 0.5,
            ],
        ],
        'package' => '@opencode/ai/providers/openrouter',
        'settings' => [
            'baseURL' => 'https://example.test/api',
        ],
    ];
    Process::preventStrayProcesses();
    fakeOpenCode(fn () => Process::result(output: json_encode([
        'data' => [
            [
                ...$metadata,
                'providerID' => 'different-provider',
                'name' => 'Wrong provider',
            ],
            [
                ...$metadata,
                'id' => 'different-model',
                'name' => 'Wrong model',
            ],
            $metadata,
        ],
    ], JSON_THROW_ON_ERROR)));

    $models = app(AgentService::class)->getPreferredModels();

    expect($models)->toBeInstanceOf(Collection::class);
    expect($models->modelKeys())->toBe([$preferredModel->id, $missingModel->id]);
    expect($models->first())->toBeInstanceOf(PreferredModel::class)
        ->name->toBe('Saved name')
        ->metadata->toBe($metadata);
    expect($models->last()->metadata)->toBeNull();
    expect($preferredModel->fresh()->getAttributes())->not->toHaveKey('metadata');
    Process::assertRanTimes(fn (PendingProcess $process) => openCodeArguments($process) === ['opencode', 'api', 'get', '/api/model'], 1);
});

test('an empty preferred list returns no catalog models', function () {
    config([
        'services.opencode.binary' => 'opencode',
    ]);
    Process::preventStrayProcesses();
    fakeOpenCode(fn () => Process::result(output: json_encode([
        'data' => [
            [
                'id' => 'openai/gpt-6-luna',
                'providerID' => 'openrouter',
            ],
        ],
    ], JSON_THROW_ON_ERROR)));

    expect(app(AgentService::class)->getPreferredModels())->toBeEmpty();

    Process::assertRanTimes(fn (PendingProcess $process) => openCodeArguments($process) === ['opencode', 'api', 'get', '/api/model'], 1);
});

test('preferred models remain listed when the catalog is empty', function () {
    config([
        'services.opencode.binary' => 'opencode',
    ]);
    $preferredModel = PreferredModel::create([
        'provider_id' => 'openrouter',
        'model_id' => 'openai/gpt-6-luna',
        'name' => 'GPT-6 Luna',
    ]);
    Process::preventStrayProcesses();
    fakeOpenCode(fn () => Process::result(output: '{"data":[]}'));

    $models = app(AgentService::class)->getPreferredModels();

    expect($models->modelKeys())->toBe([$preferredModel->id]);
    expect($models->first()->metadata)->toBeNull();
    Process::assertRanTimes(fn (PendingProcess $process) => openCodeArguments($process) === ['opencode', 'api', 'get', '/api/model'], 1);
});
