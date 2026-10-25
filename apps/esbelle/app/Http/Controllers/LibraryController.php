<?php

namespace App\Http\Controllers;

use App\Http\Resources\FileResource;
use App\Services\FileService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class LibraryController extends Controller
{
    public function __construct(private readonly FileService $fileService) {}

    public function index(Request $request)
    {
        $filesRaw = $this->fileService->getFiles($request->user());
        $files = FileResource::collection($filesRaw)->resolve();

        $json = [
            'string' => 'Hello, world!',
            'empty_string' => '',
            'whitespace' => "  spaces\tand tabs\nand newlines  ",
            'escaped' => 'Quotes: "hello", backslash: \\, slash: /',
            'unicode' => 'こんにちは — café — مرحبا — 🚀',
            'html' => '<script>alert("hello")</script>',
            'url' => 'https://example.com/path?foo=bar&baz=1',
            'long_string' => str_repeat('A long string to test wrapping. ', 20),

            'integer' => 42,
            'zero' => 0,
            'negative' => -42,
            'decimal' => 3.14159,
            'negative_decimal' => -0.125,
            'large_number' => 9007199254740991,
            'small_number' => 1.23e-10,

            'true' => true,
            'false' => false,
            'null' => null,

            'empty_array' => [],
            'empty_object' => (object) [],

            'strings' => ['one', 'two', 'three'],
            'numbers' => [0, 1, -1, 1.5, 1e10],
            'mixed' => ['text', 123, true, false, null, [], (object) []],

            'object' => [
                'id' => 1,
                'name' => 'Example',
                'active' => true,
                'deleted_at' => null,
            ],

            'objects' => [
                ['id' => 1, 'name' => 'First'],
                ['id' => 2, 'name' => 'Second'],
            ],

            'nested_arrays' => [
                [1, 2, 3],
                [4, [5, [6, [7]]]],
                [],
            ],

            'deeply_nested' => [
                'level_2' => [
                    'level_3' => [
                        'level_4' => [
                            'level_5' => [
                                'value' => 'Deep value',
                                'children' => [['id' => 1], ['id' => 2]],
                            ],
                        ],
                    ],
                ],
            ],

            'special_keys' => [
                '' => 'Empty key',
                'key with spaces' => 'Spaces',
                'key.with.dots' => 'Dots',
                'key:with:colons' => 'Colons',
                'key"with"quotes' => 'Quotes',
                "key\nwith\nnewlines" => 'Newlines',
                '🔑' => 'Unicode key',
            ],

            'search_examples' => [
                'user_id' => 123,
                'uid' => '5a2ac740-a999-43bf-9b27-a7bf8c75ba30',
                'repeated' => 'match match match MATCH Match',
                'adjacent' => 'aaaa',
                'punctuation' => '"uid": "example",',
                'accents' => 'café cafe CAFÉ',
            ],
        ];

        return response()->json($json, 200, [], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        return Inertia::render('library/Index', [
            'libraryItems' => $files,
        ]);
    }
}
