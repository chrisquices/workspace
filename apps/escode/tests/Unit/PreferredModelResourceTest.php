<?php

use App\Http\Resources\PreferredModelResource;
use App\Models\PreferredModel;
use Illuminate\Http\Request;

test('preferred model resources nest useful metadata without provider configuration or price calculations', function () {
    $preferredModel = new PreferredModel;
    $preferredModel->setRawAttributes([
        'id' => 7,
        'provider_id' => 'openrouter',
        'model_id' => 'openai/gpt-6-luna',
        'name' => 'GPT-6 Luna',
        'created_at' => '2026-09-24 00:00:00',
        'updated_at' => '2026-09-24 00:00:00',
        'metadata' => [
            'id' => 'openai/gpt-6-luna',
            'providerID' => 'openrouter',
            'name' => 'Remote name',
            'family' => 'gpt-luna',
            'package' => '@opencode/ai/providers/openrouter',
            'settings' => [
                'baseURL' => 'https://example.test/api',
            ],
            'headers' => [
                'X-Title' => 'opencode',
            ],
            'cost' => [
                [
                    'input' => 0.1,
                    'output' => 0.5,
                    'cache' => [
                        'read' => 0.01,
                        'write' => 0.125,
                    ],
                ],
                [
                    'tier' => [
                        'type' => 'context',
                        'size' => 272000,
                    ],
                    'input' => 0.2,
                    'output' => 0.75,
                ],
            ],
            'limit' => [
                'context' => 1050000,
                'input' => 922000,
                'output' => 128000,
            ],
            'capabilities' => [
                'tools' => true,
                'input' => ['text', 'image', 'pdf'],
                'output' => ['text'],
            ],
            'variants' => [
                [
                    'id' => 'none',
                    'settings' => [
                        'reasoning' => [
                            'effort' => 'none',
                        ],
                    ],
                ],
                [
                    'id' => 'high',
                    'settings' => [
                        'reasoning' => [
                            'effort' => 'high',
                        ],
                    ],
                ],
            ],
            'status' => 'active',
            'enabled' => true,
        ],
    ]);

    expect((new PreferredModelResource($preferredModel))->resolve(new Request))->toBe([
        'id' => 7,
        'providerId' => 'openrouter',
        'modelId' => 'openai/gpt-6-luna',
        'name' => 'GPT-6 Luna',
        'metadata' => [
            'cost' => [
                [
                    'input' => 0.1,
                    'output' => 0.5,
                    'cache' => [
                        'read' => 0.01,
                        'write' => 0.125,
                    ],
                ],
                [
                    'tier' => [
                        'type' => 'context',
                        'size' => 272000,
                    ],
                    'input' => 0.2,
                    'output' => 0.75,
                ],
            ],
            'limit' => [
                'context' => 1050000,
                'input' => 922000,
                'output' => 128000,
            ],
            'capabilities' => [
                'tools' => true,
                'input' => ['text', 'image', 'pdf'],
                'output' => ['text'],
            ],
            'variants' => ['none', 'high'],
            'status' => 'active',
            'enabled' => true,
        ],
    ]);
});

test('preferred model resources handle missing and unavailable metadata', function (array $attributes, array $expected) {
    $preferredModel = new PreferredModel;
    $preferredModel->setRawAttributes($attributes);

    expect((new PreferredModelResource($preferredModel))->resolve(new Request))->toBe($expected);
})->with([
    'metadata was not loaded' => [
        [
            'name' => 'GPT-6 Luna',
        ],
        [
            'name' => 'GPT-6 Luna',
            'metadata' => [],
        ],
    ],
    'model was not found' => [
        [
            'name' => 'GPT-6 Luna',
            'metadata' => null,
        ],
        [
            'name' => 'GPT-6 Luna',
            'metadata' => [],
        ],
    ],
    'missing optional metadata and disabled model' => [
        [
            'metadata' => [
                'enabled' => false,
            ],
        ],
        [
            'metadata' => [
                'cost' => [],
                'limit' => null,
                'capabilities' => null,
                'variants' => [],
                'status' => null,
                'enabled' => false,
            ],
        ],
    ],
]);
