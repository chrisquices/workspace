<?php

use App\Http\Resources\PreferredModelResource;
use App\Models\PreferredModel;
use Illuminate\Http\Request;

test('preferred model resources preserve raw metadata and add formatted display values', function () {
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
                    'inputFormatted' => '$0.1',
                    'output' => 0.5,
                    'outputFormatted' => '$0.5',
                    'cache' => [
                        'read' => 0.01,
                        'readFormatted' => '$0.01',
                        'write' => 0.125,
                        'writeFormatted' => '$0.125',
                    ],
                ],
                [
                    'tier' => [
                        'type' => 'context',
                        'size' => 272000,
                        'sizeFormatted' => '272K',
                    ],
                    'input' => 0.2,
                    'inputFormatted' => '$0.2',
                    'output' => 0.75,
                    'outputFormatted' => '$0.75',
                ],
            ],
            'limit' => [
                'context' => 1050000,
                'contextFormatted' => '1M',
                'input' => 922000,
                'inputFormatted' => '922K',
                'output' => 128000,
                'outputFormatted' => '128K',
            ],
            'capabilities' => [
                'tools' => true,
                'input' => ['text', 'image', 'pdf'],
                'output' => ['text'],
                'inputFormatted' => ['Text', 'Image', 'PDF'],
                'outputFormatted' => ['Text'],
            ],
            'variants' => ['none', 'high'],
            'variantsFormatted' => ['Auto', 'High'],
            'status' => 'active',
            'statusFormatted' => 'Active',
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
                'variantsFormatted' => [],
                'status' => null,
                'statusFormatted' => null,
                'enabled' => false,
            ],
        ],
    ],
]);

test('preferred model variants have mapped labels in the same order as their identifiers', function () {
    $preferredModel = new PreferredModel;
    $preferredModel->setRawAttributes([
        'metadata' => [
            'variants' => [
                [
                    'id' => 'none',
                ],
                [
                    'id' => 'minimal',
                ],
                [
                    'id' => 'low',
                ],
                [
                    'id' => 'medium',
                ],
                [
                    'id' => 'high',
                ],
                [
                    'id' => 'xhigh',
                ],
                [
                    'id' => 'max',
                ],
                [
                    'id' => 'ultra',
                ],
                [
                    'id' => 'custom-effort',
                ],
            ],
        ],
    ]);

    $resource = (new PreferredModelResource($preferredModel))->resolve(new Request);

    expect($resource['metadata']['variants'])->toBe(['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'ultra', 'custom-effort']);
    expect($resource['metadata']['variantsFormatted'])->toBe(['Auto', 'Minimal', 'Low', 'Medium', 'High', 'XHigh', 'Max', 'Ultra', 'Custom Effort']);
});

test('every price tier formats zero and fractional prices without converting them', function () {
    $preferredModel = new PreferredModel;
    $preferredModel->setRawAttributes([
        'metadata' => [
            'cost' => [
                [
                    'tier' => [
                        'type' => 'context',
                        'size' => 200000,
                    ],
                    'input' => 0,
                    'output' => 1234.5,
                    'cache' => [
                        'read' => 0.000001,
                        'write' => 0.0125,
                    ],
                ],
            ],
            'limit' => [
                'context' => 0,
            ],
            'capabilities' => [
                'tools' => false,
                'input' => [],
                'output' => ['audio', 'video'],
            ],
        ],
    ]);

    $resource = (new PreferredModelResource($preferredModel))->resolve(new Request);

    expect($resource['metadata']['cost'])->toBe([
        [
            'tier' => [
                'type' => 'context',
                'size' => 200000,
                'sizeFormatted' => '200K',
            ],
            'input' => 0,
            'inputFormatted' => '$0',
            'output' => 1234.5,
            'outputFormatted' => '$1,234.5',
            'cache' => [
                'read' => 0.000001,
                'readFormatted' => '$0.000001',
                'write' => 0.0125,
                'writeFormatted' => '$0.0125',
            ],
        ],
    ]);
    expect($resource['metadata']['limit'])->toBe([
        'context' => 0,
        'contextFormatted' => '0',
    ]);
    expect($resource['metadata']['capabilities'])->toBe([
        'tools' => false,
        'input' => [],
        'output' => ['audio', 'video'],
        'inputFormatted' => [],
        'outputFormatted' => ['Audio', 'Video'],
    ]);
});
