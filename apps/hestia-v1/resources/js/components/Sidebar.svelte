<script lang="ts">
    import { setContext } from 'svelte';

    import CategoryDialogs from '@/components/CategoryDialogs.svelte';
    import { Button } from '@/components/ui/button';
    import * as ContextMenu from '@/components/ui/context-menu';
    import { resetSelection } from '@/lib/stores/selection';

    import { createSidebar } from '@/lib/stores/sidebar.svelte';
    import { createDialog } from '@/lib/utils/dialog.svelte';

    import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
    import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
    import PencilIcon from '@lucide/svelte/icons/pencil';
    import PlusIcon from '@lucide/svelte/icons/plus';
    import Rows3Icon from '@lucide/svelte/icons/rows-3';
    import Trash2Icon from '@lucide/svelte/icons/trash-2';

    import type { Snippet } from 'svelte';

    interface Props {
        title?: string;
        module: string;
        direction: 'left' | 'right';
        items?: any[];
        selectedUid?: string;
        contextMenuName?: string;
        skeleton?: boolean;
        children?: Snippet;
    }

    let { title, module, direction, items = [], selectedUid, contextMenuName = 'Sidebar', skeleton = false, children }: Props = $props();

    let sidebar: any = null;
    let newCategoryDialog: any = null;
    let editCategoryDialog: any = null;
    let deleteCategoryDialog: any = null;
    let hasCategories = false;

    if (!skeleton) {
        sidebar = createSidebar(`${module}-sidebar-expanded`, selectedUid, items);

        newCategoryDialog = createDialog({ name: 'New Category' });
        editCategoryDialog = createDialog({ uid: '', name: '', order: null, isDefault: false });
        deleteCategoryDialog = createDialog();

        hasCategories = items.some((item) => item.isCategory);

        setContext('sidebar', {
            ...sidebar,
            newCategoryDialog,
            editCategoryDialog,
            deleteCategoryDialog,
        });
    }
</script>

{#if skeleton}
    <div class="hidden lg:flex lg:flex-col h-full transition-[width,transform,opacity] duration-300 flex-shrink-0 w-80 {direction === 'left' ? 'border-r' : 'border-l'} border-border">
        <div class="h-full flex flex-col">
            <!--{#if title}-->
            <!--    <div class="flex justify-start items-center w-full gap-2 font-medium flex-shrink-0 px-4 h-10">-->
            <!--        <span class="truncate">{title}</span>-->
            <!--    </div>-->
            <!--{/if}-->

            <div class="h-full flex-grow min-h-0 overflow-y-scroll no-scrollbar">
                {@render children?.()}
            </div>
        </div>
    </div>
{:else}
    <ContextMenu.Root>
        <ContextMenu.Trigger>
            <div class="hidden lg:flex lg:flex-col h-full transition-[width,transform,opacity] duration-300 flex-shrink-0 w-80 {direction === 'left' ? 'border-r' : 'border-l'} border-border">
                <div class="h-full flex flex-col">

                    <!--{#if title}-->
                    <!--    <div class="flex justify-start items-center w-full gap-2 font-medium flex-shrink-0 px-4 h-10 border-b border-border">-->
                    <!--        <span class="truncate">{title}</span>-->
                    <!--    </div>-->
                    <!--{/if}-->

                    <div class="h-full flex-grow min-h-0 overflow-y-scroll no-scrollbar">
                        {@render children?.()}
                    </div>
                </div>
            </div>
        </ContextMenu.Trigger>

        <ContextMenu.Content>
            <ContextMenu.Group>
                <ContextMenu.Item disabled>
                    <Rows3Icon size={16} />
                    {contextMenuName}
                </ContextMenu.Item>

                <ContextMenu.Separator />

                {#if hasCategories}
                    <ContextMenu.Item onclick={() => newCategoryDialog.open()}>
                        <PlusIcon size={16} />
                        Add Category
                    </ContextMenu.Item>
                {/if}
            </ContextMenu.Group>
        </ContextMenu.Content>
    </ContextMenu.Root>

    <CategoryDialogs {module} {newCategoryDialog} {editCategoryDialog} {deleteCategoryDialog} {resetSelection} />
{/if}
