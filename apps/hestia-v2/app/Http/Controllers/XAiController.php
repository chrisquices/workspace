<?php

namespace App\Http\Controllers;

use App\Enums\Module;
use App\Helpers\FileHelper;
use App\Http\Requests\XAi\GenerateImageRequest;
use App\Http\Requests\XAi\GenerateVideoRequest;
use App\Jobs\PollXAiVideoJob;
use App\Models\Category;
use App\Models\XAiGeneration;
use App\Services\CategoryService;
use App\Services\XAiService;
use Inertia\Inertia;

class XAiController extends Controller
{
    public function index()
    {
        $defaultCategoryUid = CategoryService::getDefaultCategoryUidByModule(Module::XAi);

        return redirect()->route('xai.show', $defaultCategoryUid);
    }

    public function show(string $categoryUid)
    {
        $isValidCategory = CategoryService::isValidCategoryUid(Module::XAi, $categoryUid);

        if (! $isValidCategory) {
            return redirect()->route('xai.index');
        }

        $categories = CategoryService::getCategories(Module::XAi);
        $selectedCategory = collect($categories)->firstWhere('uid', $categoryUid);
        $category = Category::where('uid', $categoryUid)->firstOrFail();

        $generations = XAiGeneration::query()
            ->with(['files' => fn ($q) => $q->where('type', 'output')->with('file')])
            ->where('category_id', $category->id)
            ->orderByDesc('created_at')
            ->limit(50)
            ->get()
            ->map(fn ($g) => [
                'uid' => $g->uid,
                'type' => $g->type,
                'status' => $g->status,
                'prompt' => $g->prompt,
                'resultUrl' => $g->result_url,
                'resultContent' => $g->result_content,
                'resultMetadata' => $g->result_metadata,
                'createdAt' => $g->created_at,
                'outputFiles' => $g->files->map(fn ($gf) => [
                    'uid' => $gf->file->uid,
                    'thumbUrl' => FileHelper::getThumbUrl($gf->file->uid),
                    'streamUrl' => route('files.stream', $gf->file->uid),
                ])->values()->toArray(),
            ])
            ->values()
            ->toArray();

        return Inertia::render('XAi/Index', [
            'categories' => $categories,
            'selectedCategory' => $selectedCategory,
            'generations' => $generations,
            'isGenerating' => XAiService::isGenerating(),
        ]);
    }

    public function generateImage(GenerateImageRequest $request)
    {
        $validated = $request->validated();

        $category = Category::where('uid', $validated['categoryUid'])->firstOrFail();

        $generation = XAiService::generateImage(
            $category->id,
            $validated['prompt'],
            $validated['model'] ?? 'grok-imagine-image',
            $validated['n'] ?? 1,
            $validated['resolution'] ?? '2k',
            $validated['image'] ?? null,
        );

        if ($generation->status === 'failed') {
            return back()->with('error', 'Image generation failed.');
        }

        return back()->with('success', 'Image generated successfully.');
    }

    public function generateVideo(GenerateVideoRequest $request)
    {
        $validated = $request->validated();

        $category = Category::where('uid', $validated['categoryUid'])->firstOrFail();

        $generation = XAiService::submitVideoGeneration(
            $category->id,
            $validated['prompt'],
            $validated['model'] ?? 'grok-imagine-video',
            $validated['resolution'] ?? '720p',
            $validated['duration'] ?? 5,
            $validated['image'] ?? null,
        );

        if ($generation->status === 'failed') {
            return back()->with('error', 'Video generation failed.');
        }

        if ($generation->status === 'processing' && $generation->provider_generation_id) {
            PollXAiVideoJob::dispatch($generation->uid);
        }

        return back()->with('success', 'Video generation submitted.');
    }
}
