<script lang="ts">
    void [ArrowLeftRightIcon, ChevronLeftIcon, ChevronRightIcon, PencilIcon, PlusIcon, Rows3Icon, Trash2Icon, ButtonGroup, ContextMenu, Dialog, Form];

    import { router } from '@inertiajs/svelte';
    import ArrowLeftRightIcon from '@lucide/svelte/icons/arrow-left-right';
    import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left';
    import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
    import PencilIcon from '@lucide/svelte/icons/pencil';
    import PlusIcon from '@lucide/svelte/icons/plus';
    import Rows3Icon from '@lucide/svelte/icons/rows-3';
    import Trash2Icon from '@lucide/svelte/icons/trash-2';
    import type { Category } from '$lib/types/categories';
    import CategoryController from '@/actions/App/Http/Controllers/CategoryController';
    import { Button } from '@/components/ui/button';
    import * as ButtonGroup from '@/components/ui/button-group';
    import * as ContextMenu from '@/components/ui/context-menu';
    import * as Dialog from '@/components/ui/dialog';
    import * as Form from '@/components/ui/form';
    import { Input } from '@/components/ui/input';
    import { Label } from '@/components/ui/label';
    import { resetSelection } from '@/lib/stores/selection';
    import { createDialog } from '@/lib/utils/dialog.svelte';
    import { Separator } from '@/components/ui/separator';

    interface Props {
        module: string;
        categories: Category[];
        selectedCategory?: Category;
        onDrop?: (uid: string, targetUid: string | null) => void;
    }

    let { module, categories, selectedCategory, onDrop }: Props = $props();

    let dragOverUid = $state<string | null>(null);

    let newCategoryDialog = createDialog({ name: 'New Category' });
    let editCategoryDialog = createDialog({ uid: '', name: '', newName: '', order: null, isDefault: false });
    let deleteCategoryDialog = createDialog();

    function handleDragOver(event: DragEvent, categoryUid: string): void {
        if (!onDrop) {
            return;
        }

        event.preventDefault();
        dragOverUid = categoryUid;
    }

    function handleDragLeave(): void {
        dragOverUid = null;
    }

    function handleDrop(event: DragEvent, categoryUid: string): void {
        if (!onDrop) {
            return;
        }

        event.preventDefault();
        dragOverUid = null;

        const raw = event.dataTransfer?.getData('application/json') || event.dataTransfer?.getData('text/plain');

        if (!raw) {
            return;
        }

        try {
            const item = JSON.parse(raw);
            const uid = item?.uid ?? item;

            if (uid) {
                onDrop(uid, categoryUid);
            }
        } catch {
            // raw might just be a plain uid string
            if (raw.trim()) {
                onDrop(raw.trim(), categoryUid);
            }
        }
    }

    function storeCategory(): void {
        router.post(
            CategoryController.store(),
            {
                module,
                name: newCategoryDialog.state.name
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    resetSelection();
                    newCategoryDialog.close();
                }
            }
        );
    }

    function updateCategory(): void {
        router.post(
            CategoryController.update(),
            {
                categoryUid: editCategoryDialog.target?.uid || '',
                name: editCategoryDialog.state.name
            },
            {
                preserveState: true,
                preserveScroll: true,
                onSuccess: () => {
                    resetSelection();
                    editCategoryDialog.close();
                }
            }
        );
    }

    function deleteCategory(): void {
        router.post(
            CategoryController.delete(),
            {
                categoryUid: deleteCategoryDialog.target?.uid || ''
            },
            {
                preserveState: true,
                preserveScroll: true,
                onSuccess: () => {
                    resetSelection();
                    deleteCategoryDialog.close();
                }
            }
        );
    }

    function reorderCategory(category: Category, direction: 'up' | 'down'): void {
        router.post(
            CategoryController.reorder(),
            {
                categoryUid: category.uid,
                direction
            },
            {
                preserveState: true,
                preserveScroll: true
            }
        );
    }
</script>

<ButtonGroup.Root class="mr-auto">

    {#each categories as item (item.uid)}
        <ContextMenu.Root>
            <ContextMenu.Trigger>
                {#snippet child({ props })}
                    <Button
                        {...props}
                        href={item.url}
                        variant={selectedCategory?.uid === item.uid ? 'secondary' : 'outline'}
                        class={dragOverUid === item.uid ? 'ring-2 ring-ring' : ''}
                        ondragover={(e) => handleDragOver(e, item.uid)}
                        ondragleave={handleDragLeave}
                        ondrop={(e) => handleDrop(e, item.uid)}
                        onauxclick={(e) => {
                            if (e.button !== 1 || !item.url) {
                                return;
                            }

                            e.preventDefault();
                            window.open(item.url, '_blank');
                        }}
                        onmouseenter={() => {
                            if (!item.url) {
                                return;
                            }

                            router.prefetch(item.url, {}, { cacheFor: 3000 });
                        }}
                    >
                        {item.name}
                    </Button>
                {/snippet}
            </ContextMenu.Trigger>

            <ContextMenu.Content>
                <ContextMenu.Group>

                    <!-- Category Name -->
                    <ContextMenu.Item disabled>
                        <Rows3Icon />
                        {item.name}
                    </ContextMenu.Item>

                    <!-- Separator -->
                    <ContextMenu.Separator />

                    <!-- Rename -->
                    <ContextMenu.Item
                        onclick={() => editCategoryDialog.open(item, { name: item.name, newName: item.name })}>
                        <PencilIcon />
                        Rename
                    </ContextMenu.Item>

                    <!-- Order -->
                    {#if categories.length > 1}
                        <ContextMenu.Sub>
                            <ContextMenu.SubTrigger>
                                <ArrowLeftRightIcon />
                                Order
                            </ContextMenu.SubTrigger>

                            <ContextMenu.SubContent>
                                {#if categories[0].uid !== item.uid}
                                    <ContextMenu.Item onclick={() => reorderCategory(item, 'up')}>
                                        <ChevronLeftIcon />
                                        Move Left
                                    </ContextMenu.Item>
                                {/if}

                                {#if categories[categories.length - 1].uid !== item.uid}
                                    <ContextMenu.Item onclick={() => reorderCategory(item, 'down')}>
                                        <ChevronRightIcon />
                                        Move Right
                                    </ContextMenu.Item>
                                {/if}
                            </ContextMenu.SubContent>
                        </ContextMenu.Sub>
                    {/if}

                    <!-- Delete -->
                    {#if categories.length > 1}
                        <ContextMenu.Item onclick={() => deleteCategoryDialog.open(item)}>
                            <Trash2Icon />
                            Delete
                        </ContextMenu.Item>
                    {/if}
                </ContextMenu.Group>
            </ContextMenu.Content>
        </ContextMenu.Root>
    {/each}

    <!-- New/Add/Create -->
    <Button variant="ghost" onclick={() => newCategoryDialog.open()}>
        <PlusIcon />
    </Button>
</ButtonGroup.Root>

<!-- New Category -->
<Dialog.Root bind:open={newCategoryDialog.isOpen}>
    <Dialog.Content>
        <Dialog.Header>
            <Dialog.Title>New Category</Dialog.Title>
        </Dialog.Header>

        <Dialog.Body>

            <!-- Name -->
            <Form.InputBlock>
                <Label for="category-name">Name</Label>
                <Input
                    bind:value={newCategoryDialog.state.name}
                    id="category-name"
                    name="name"
                    required
                    placeholder="Enter category name"
                    onfocus={(e) => e.currentTarget.select()}
                    onkeydown={(e) => e.key === 'Enter' && storeCategory()}
                />
            </Form.InputBlock>
        </Dialog.Body>

        <Dialog.Footer>

            <!-- Create -->
            <Button onclick={() => storeCategory()}>Create</Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>

<!-- Edit Category -->
<Dialog.Root bind:open={editCategoryDialog.isOpen}>
    <Dialog.Content>
        <Dialog.Header>
            <Dialog.Title>Edit Category "{editCategoryDialog.target?.name || ''}"</Dialog.Title>
        </Dialog.Header>

        <Dialog.Body>

            <!-- Name -->
            <Form.InputBlock>
                <Label for="category-update-name">Name</Label>
                <Input
                    bind:value={editCategoryDialog.state.name}
                    id="category-update-name"
                    name="name"
                    required
                    placeholder="Enter name"
                    onfocus={(e) => e.currentTarget.select()}
                    onkeydown={(e) => e.key === 'Enter' && updateCategory()}
                />
            </Form.InputBlock>
        </Dialog.Body>
        <Dialog.Footer>

            <!-- Save -->
            <Button onclick={() => updateCategory()}>Save</Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>

<!-- Delete Category -->
<Dialog.Root bind:open={deleteCategoryDialog.isOpen}>
    <Dialog.Content>
        <Dialog.Header>
            <Dialog.Title>Delete "{deleteCategoryDialog.target?.name}"</Dialog.Title>
            <Dialog.Description>This action cannot be undone.</Dialog.Description>
        </Dialog.Header>

        <Dialog.Footer>

            <!-- Delete -->
            <Button variant="destructive" onclick={() => deleteCategory()}>Delete</Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>
