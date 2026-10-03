<!--<script lang="ts">-->
<!--    import { router } from '@inertiajs/svelte';-->
<!--    import { onMount } from 'svelte';-->
<!--    import { toast } from 'svelte-sonner';-->

<!--    import AppLayout from '@/components/AppLayout.svelte';-->

<!--    import Content from '@/components/Content.svelte';-->
<!--    import Sidebar from '@/components/Sidebar.svelte';-->
<!--    import { Button } from '@/components/ui/button';-->
<!--    import * as ContextMenu from '@/components/ui/context-menu';-->
<!--    import * as Form from '@/components/ui/form';-->
<!--    import * as Detail from '@/components/ui/detail';-->
<!--    import { Label } from '@/components/ui/label';-->

<!--    import SettingController from '@/actions/App/Http/Controllers/SettingController';-->

<!--    import { csrfToken } from '@/lib/utils';-->

<!--    import Rows3Icon from '@lucide/svelte/icons/rows-3';-->
<!--    import SettingsIcon from '@lucide/svelte/icons/settings';-->
<!--    import type { Category } from '@/lib/types/categories';-->
<!--    import type { Bookmarks } from '@/lib/types/bookmarks';-->
<!--    import SidebarItemAlt from '@/components/SidebarItemAlt.svelte';-->
<!--    import { resetSelection } from '@/lib/stores/selection';-->
<!--    import UserIcon from '@lucide/svelte/icons/user';-->

<!--    // Props-->
<!--    interface Props {-->
<!--        categories: Category[];-->
<!--        isDemo: boolean;-->
<!--    }-->

<!--    let { categories, isDemo }: Props = $props();-->

<!--    // region -&#45;&#45; Sync Files From Disk &#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;&#45;-->
<!--    let isSyncingFileFromDisk = $state(false);-->
<!--    let syncFileFromDiskProgress = $state({ current: 0, total: 0 });-->

<!--    async function syncFilesFromDisk() {-->
<!--        router.get(-->
<!--            SettingController.syncFilesFromDisk(),-->
<!--            {},-->
<!--            {-->
<!--                preserveState: true,-->
<!--                preserveScroll: true,-->
<!--                onStart: () => {-->
<!--                },-->
<!--                onSuccess: () => {-->
<!--                    isSyncingFileFromDisk = true;-->
<!--                    toast.success('Sync started');-->
<!--                },-->
<!--                onError: () => {-->
<!--                    toast.error('Failed to start sync');-->
<!--                },-->
<!--                onFinish: () => {-->
<!--                }-->
<!--            }-->
<!--        );-->
<!--    }-->

<!--    // endregion-->
<!--</script>-->

<!--<AppLayout>-->

<!--    &lt;!&ndash; Content &ndash;&gt;-->
<!--    <ContextMenu.Root>-->
<!--        <ContextMenu.Trigger onclick={resetSelection} class="h-full w-full relative">-->
<!--            <Content class="overflow-y-auto grow min-h-0 p-0 2xl:max-w-8xl mx-auto p-6">-->

<!--                {#if isDemo}-->
<!--                    <div class="flex h-full items-center justify-center">-->
<!--                        <p class="text-center">This feature is not available in demo mode.</p>-->
<!--                    </div>-->
<!--                {:else}-->
<!--                    &lt;!&ndash; Sync File System &ndash;&gt;-->
<!--                    <Detail.Container class="flex items-center border border-border rounded-md bg-ultra-card w-full gap-6">-->

<!--                        &lt;!&ndash; Sync File System &ndash;&gt;-->
<!--                        <Detail.Block class="flex-col grow min-w-0 w-full">-->
<!--                            <Detail.Label>Sync File System</Detail.Label>-->
<!--                            <Detail.Value class="text-left">-->
<!--                                Wipes the "files" table and its thumbs. Then syncs it back with the filesystem.-->
<!--                            </Detail.Value>-->
<!--                        </Detail.Block>-->

<!--                        &lt;!&ndash; Sync File System &ndash;&gt;-->
<!--                        <Detail.Block class="flex-col w-auto">-->
<!--                            <Button onclick={() => syncFilesFromDisk()}>Sync File System</Button>-->
<!--                        </Detail.Block>-->

<!--                    </Detail.Container>-->
<!--                {/if}-->

<!--            </Content>-->
<!--        </ContextMenu.Trigger>-->

<!--        <ContextMenu.Content>-->
<!--            <ContextMenu.Group>-->

<!--                &lt;!&ndash; Settings &ndash;&gt;-->
<!--                <ContextMenu.Item disabled>-->
<!--                    <SettingsIcon />-->
<!--                    Settings-->
<!--                </ContextMenu.Item>-->

<!--                &lt;!&ndash; Separator &ndash;&gt;-->
<!--                <ContextMenu.Separator />-->
<!--            </ContextMenu.Group>-->
<!--        </ContextMenu.Content>-->
<!--    </ContextMenu.Root>-->
<!--</AppLayout>-->
