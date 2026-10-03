<script lang="ts">

    import FileUpIcon from '@lucide/svelte/icons/file-up';

    void [ImageIcon, Loader2Icon, SearchIcon, SparklesIcon, VideoIcon, Card, Empty, Form];

    import { Link, router } from '@inertiajs/svelte';
    import ImageIcon from '@lucide/svelte/icons/image';
    import Loader2Icon from '@lucide/svelte/icons/loader-2';
    import SearchIcon from '@lucide/svelte/icons/search';
    import SparklesIcon from '@lucide/svelte/icons/sparkles';
    import VideoIcon from '@lucide/svelte/icons/video';
    import { onDestroy, onMount } from 'svelte';
    import { toast } from 'svelte-sonner';
    import XAiController from '@/actions/App/Http/Controllers/XAiController';
    import AppLayout from '@/components/AppLayout.svelte';
    import CategoriesButtonGroup from '@/components/CategoriesButtonGroup.svelte';
    import { Button } from '@/components/ui/button';
    import * as ButtonGroup from '@/components/ui/button-group';
    import * as Card from '@/components/ui/card';
    import * as Empty from '@/components/ui/empty';
    import * as Form from '@/components/ui/form';
    import { Label } from '@/components/ui/label';
    import { Textarea } from '@/components/ui/textarea';
    import { loading } from '@/lib/stores/loading.svelte';
    import type { Category } from '@/lib/types/categories';
    import { createEcho } from '@/lib/utils/echo';
    import * as Sidebar from '@/components/ui/sidebar';
    import HouseIcon from '@lucide/svelte/icons/house';
    import * as ContextMenu from '@/components/ui/context-menu';
    import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left';
    import ArrowLeftRightIcon from '@lucide/svelte/icons/arrow-left-right';
    import Rows3Icon from '@lucide/svelte/icons/rows-3';
    import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
    import PencilIcon from '@lucide/svelte/icons/pencil';
    import PlusIcon from '@lucide/svelte/icons/plus';
    import Trash2Icon from '@lucide/svelte/icons/trash-2';
    import * as Grid from '@/components/ui/grid';

    interface OutputFile {
        uid: string;
        thumbUrl: string | null;
        streamUrl: string;
    }

    interface Generation {
        uid: string;
        type: 'search' | 'image' | 'video';
        status: 'pending' | 'processing' | 'succeeded' | 'failed';
        prompt: string;
        resultUrl: string | null;
        resultContent: string | null;
        resultMetadata: Record<string, unknown> | null;
        createdAt: string;
        outputFiles: OutputFile[];
    }

    interface Props {
        categories: Category[];
        selectedCategory: Category;
        generations: Generation[];
        isGenerating: boolean;
    }

    let { categories, selectedCategory, generations = $bindable([]), isGenerating }: Props = $props();

    type Mode = 'image' | 'video';

    const modelsByMode: Record<Mode, string[]> = {
        image: ['grok-imagine-image', 'grok-imagine-image-quality'],
        video: ['grok-imagine-video'],
    };

    let activeMode = $state<Mode>('image');
    let prompt = $state('');
    let selectedModel = $state('grok-imagine-image');
    let sourceImageBase64 = $state<string | null>(null);

    $effect(() => {
        selectedModel = modelsByMode[activeMode][0];
    });

    function handleSourceFileSelect(event: Event & { currentTarget: HTMLInputElement }) {
        const file = event.currentTarget.files?.[0];
        if (!file) { return; }
        const reader = new FileReader();
        reader.onload = (e) => { sourceImageBase64 = e.target?.result as string; };
        reader.readAsDataURL(file);
    }

    let processingVideoUid = $derived(
        generations.find((g) => g.type === 'video' && g.status === 'processing')?.uid ?? null
    );

    let isRequestInFlight = $state(false);
    let isRunning = $derived(isGenerating || isRequestInFlight || !!processingVideoUid);

    const outputItems = $derived(
        generations.flatMap((g) =>
            g.outputFiles.map((f) => ({
                uid: f.uid,
                thumbUrl: f.thumbUrl ?? f.streamUrl,
                streamUrl: f.streamUrl,
                isVideo: g.type === 'video',
            }))
        )
    );

    // region --- Submit ------------------------------------------------------------------------------------------------

    function submit() {
        if (!prompt.trim()) {
            return;
        }

        const urlMap: Record<Mode, string> = {
            image: XAiController.generateImage.post().url,
            video: XAiController.generateVideo.post().url,
        };

        const loadingTextMap: Record<Mode, string> = {
            image: sourceImageBase64 ? 'Editing image' : 'Generating image',
            video: 'Submitting video generation',
        };

        const extraParams: Record<string, unknown> = { model: selectedModel };
        if (sourceImageBase64) {
            extraParams.image = sourceImageBase64;
        }

        router.post(
            urlMap[activeMode],
            { categoryUid: selectedCategory.uid, prompt, ...extraParams },
            {
                preserveScroll: true,
                onStart: () => { isRequestInFlight = true; loading.startLoading(loadingTextMap[activeMode]); },
                onSuccess: () => { isRequestInFlight = false; loading.finishLoading(0); },
                onError: (errors) => { isRequestInFlight = false; loading.finishLoading(0); toast.error(errors.message ?? 'Request failed'); },
            }
        );
    }

    // endregion

    // region --- Reverb (video polling) -------------------------------------------------------------------------------

    let echoInstance = $state<ReturnType<typeof createEcho> | null>(null);

    onMount(() => {
        echoInstance = createEcho();
        const channel = echoInstance.channel('xai');

        channel.listen('XAiVideoStatusUpdated', (e: { generationUid: string; status: string; url?: string }) => {
            const generation = generations.find((g) => g.uid === e.generationUid);

            if (!generation) {
                return;
            }

            generation.status = e.status as Generation['status'];

            if (e.status === 'succeeded') {
                generation.resultUrl = e.url ?? null;
                toast.success('Video generation complete');
            } else if (e.status === 'failed') {
                toast.error('Video generation failed');
            }
        });
    });

    onDestroy(() => {
        echoInstance?.leaveChannel('xai');
        echoInstance?.disconnect();
    });

    // endregion

    const latestGeneration = $derived(generations[0] ?? null);

    function selectItem(item) {

    }
</script>

<AppLayout>
    <Card.Root class="w-full h-full ring-0 bg-transparent">

        <!-- Header -->
        <Card.Header>
            <Card.Title>
                <SparklesIcon />
                xAI
            </Card.Title>
            <Card.Subtitle>{selectedCategory.name}</Card.Subtitle>
        </Card.Header>

        <!-- Content -->
        <Card.Content class="flex flex-row gap-6 overflow-hidden min-h-0 h-full">

            <div class="flex flex-col gap-6 h-full grow min-w-0">
                <div class="flex gap-6 min-h-0 justify-center items-center grow" style="container-type: size">

                    <!-- Column 1: source (upload in edit mode) -->
                    <div
                        class="overflow-hidden rounded-md relative"
                        style="aspect-ratio: 3/4; height: min(100cqh, calc((50cqw - 1rem) * 4 / 3))"
                    >
                        {#if (activeMode === 'image' || activeMode === 'video') && !sourceImageBase64}
                            <label class="absolute inset-0 flex flex-col items-center justify-center gap-2 cursor-pointer bg-card border-2 border-dashed border-border rounded-md text-muted-foreground hover:text-foreground hover:border-foreground transition-colors">
                                <FileUpIcon class="size-8" />
                                <span class="font-medium">Upload source image</span>
                                <span class="opacity-60">Optional</span>
                                <input type="file" accept="image/*" class="hidden" onchange={handleSourceFileSelect} />
                            </label>
                        {:else}
                            <img
                                src={sourceImageBase64 ?? 'https://picsum.photos/200/300?1'}
                                alt="source"
                                class="w-full h-full object-cover"
                            />
                            {#if (activeMode === 'image' || activeMode === 'video') && sourceImageBase64}
                                <label class="absolute top-2 right-2 cursor-pointer">
                                    <Button variant="secondary" size="sm" class="pointer-events-none">Change</Button>
                                    <input type="file" accept="image/*" class="hidden" onchange={handleSourceFileSelect} />
                                </label>
                            {/if}
                        {/if}
                    </div>

                    <!-- Column 2: result -->
                    <div
                        class="relative overflow-hidden rounded-md bg-card flex items-center justify-center"
                        style="aspect-ratio: 3/4; height: min(100cqh, calc((50cqw - 1rem) * 4 / 3))"
                    >
                        {#if latestGeneration?.resultUrl}
                            <img
                                src={latestGeneration.resultUrl}
                                alt="result"
                                class="w-full h-full object-cover"
                            />
                        {:else}
                            <SparklesIcon class="size-8 text-muted-foreground opacity-30" />
                        {/if}

                        {#if isRunning}
                            <div class="absolute inset-0 bg-black/60 flex items-center justify-center rounded-md">
                                <Loader2Icon class="size-8 text-white animate-spin" />
                            </div>
                        {/if}
                    </div>
                </div>

                <!-- Film strip: generated output -->
                {#if outputItems.length > 0}
                    <Grid.Root class="flex overflow-x-auto shrink-0 snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                        {#each outputItems as item (item.uid)}
                            <ContextMenu.Root>
                                <ContextMenu.Trigger>
                                    <Grid.Item
                                        uid={item.uid}
                                        aspectRatio="aspect-[3/4]"
                                        class="h-32 shrink-0 snap-start"
                                        onclick={() => selectItem(item)}
                                    >
                                        <Grid.Image src={item.thumbUrl} alt="" isVideo={item.isVideo} />
                                    </Grid.Item>
                                </ContextMenu.Trigger>
                                <ContextMenu.Content>
                                    <ContextMenu.Item>Preview</ContextMenu.Item>
                                </ContextMenu.Content>
                            </ContextMenu.Root>
                        {/each}
                    </Grid.Root>
                {/if}

                <!-- Prompt: fills remaining vertical space, full column width -->
                <div class="w-full flex flex-col shrink-0">
                    <div class="bg-card border border-border rounded-md grow min-h-0 flex gap-4">

                    <Textarea
                        id="prompt-1"
                        bind:value={prompt}
                        placeholder="What would you like to generate?"
                        class="grow bg-transparent p-4 rounded-b-none border-none resize-none h-16"
                        onkeydown={(e) => {
                            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                                submit();
                            }
                        }}
                    />

                        <div class="p-4 flex gap-2 shrink-0 items-center flex-wrap">

                            <!-- Mode selector -->
                            <ButtonGroup.Root>
                                <Button variant={activeMode === 'image' ? 'default' : 'outline'} size="sm" disabled={isRunning} onclick={() => activeMode = 'image'}>
                                    <ImageIcon />
                                </Button>
                                <Button variant={activeMode === 'video' ? 'default' : 'outline'} size="sm" disabled={isRunning} onclick={() => activeMode = 'video'}>
                                    <VideoIcon />
                                </Button>
                            </ButtonGroup.Root>

                            <!-- Model selector -->
                            {#if modelsByMode[activeMode].length > 1}
                                <ButtonGroup.Root>
                                    {#each modelsByMode[activeMode] as model (model)}
                                        <Button variant={selectedModel === model ? 'default' : 'outline'} size="sm" disabled={isRunning} onclick={() => selectedModel = model}>
                                            {model === 'grok-imagine-image-quality' ? 'Quality' : 'Standard'}
                                        </Button>
                                    {/each}
                                </ButtonGroup.Root>
                            {/if}

                            <Button onclick={submit} disabled={isRunning || !prompt.trim()} size="icon"
                                    class="rounded-full ml-auto">
                                {#if isRunning}
                                    <Loader2Icon class="animate-spin" />
                                {:else}
                                    <SparklesIcon />
                                {/if}
                            </Button>
                        </div>
                    </div>
                </div>
            </div>
        </Card.Content>
    </Card.Root>
</AppLayout>
