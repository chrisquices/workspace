<script lang="ts">
    import { loading } from '$lib/stores/loading.svelte';

    void [NotebookIcon, PencilIcon, PlusIcon, Trash2Icon, Card, Dialog, Empty, Form, Sidebar];

    import { router, Link } from '@inertiajs/svelte';
    import NotebookIcon from '@lucide/svelte/icons/notebook';
    import PencilIcon from '@lucide/svelte/icons/pencil';
    import PlusIcon from '@lucide/svelte/icons/plus';
    import Trash2Icon from '@lucide/svelte/icons/trash-2';
    import { toast } from 'svelte-sonner';

    import NoteController from '@/actions/App/Http/Controllers/NoteController';
    import AppLayout from '@/components/AppLayout.svelte';
    import CategoriesButtonGroup from '@/components/CategoriesButtonGroup.svelte';
    import ProgressDialog from '@/components/ProgressDialog.svelte';
    import { Button } from '@/components/ui/button';
    import * as Card from '@/components/ui/card';
    import * as Dialog from '@/components/ui/dialog';
    import * as Empty from '@/components/ui/empty';
    import * as Form from '@/components/ui/form';
    import { Input } from '@/components/ui/input';
    import { Label } from '@/components/ui/label';
    import * as Sidebar from '@/components/ui/sidebar';
    import { setupKeyboardNavigation } from '@/lib/stores/keyboardNavigation';
    import { resetSelection } from '@/lib/stores/selection';
    import type { Category } from '@/lib/types/categories';
    import type { Note } from '@/lib/types/notes';
    import { createDialog } from '@/lib/utils/dialog.svelte';
    import BottomBar from '@/components/BottomBar.svelte';

    // Props
    interface Props {
        categories: Category[];
        selectedCategory: Category;
        selectedNote: Note | null;
    }

    let { categories, selectedCategory, selectedNote }: Props = $props();

    // region --- Dialogs ----------------------------------------------------------------------------------------------
    let progressDialog = createDialog({ title: '', itemsProcessed: 0, itemsTotal: 0, currentProgressPercentage: 0 });

    let newNoteDialog = createDialog({ name: 'New Note' });
    let renameNoteDialog = createDialog({ name: '', newName: '' });
    let deleteNoteDialog = createDialog();

    // endregion

    // region --- Navigation -------------------------------------------------------------------------------------------
    $effect(() => {
        return setupKeyboardNavigation({
            onSave: async () => {
                if (newNoteDialog.isOpen) {
                    const form = document.getElementById('NewNoteForm') as HTMLFormElement;
                    form?.requestSubmit();
                } else if (renameNoteDialog.isOpen) {
                    const form = document.getElementById('RenameNoteForm') as HTMLFormElement;
                    form?.requestSubmit();
                } else {
                    await saveNote();
                }
            },
            onModBackspaceOrDelete: () => {
                if (selectedNote) {
                    deleteNoteDialog.open(selectedNote);
                }
            },
            allowWhenDialogOpen: {
                onSave: () => {
                    return newNoteDialog.isOpen || renameNoteDialog.isOpen;
                }
            },
            allowInInput: {
                onSave: () => {
                    return newNoteDialog.isOpen || renameNoteDialog.isOpen || !!selectedNote;
                }
            }
        });
    });

    // endregion

    // region --- New Note ---------------------------------------------------------------------------------------------
    function createNewNote() {
        if (!newNoteDialog.state.name.trim()) {
            toast.error('Name cannot be empty');

            return;
        }

        router.post(
            NoteController.store(),
            {
                categoryUid: selectedCategory?.uid,
                title: newNoteDialog.state.name
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                    loading.startLoading('Creating note');
                },
                onSuccess: () => {
                    resetSelection();
                    loading.finishLoading(1000, () => newNoteDialog.close());
                },
                onError: () => {
                    loading.finishLoading(1000, () => toast.error('Failed to create note'));
                }
            }
        );
    }

    // endregion

    // region --- Save Note --------------------------------------------------------------------------------------------
    let noteContent = $state('');

    $effect(() => {
        noteContent = selectedNote?.content ?? '';
    });

    async function saveNote() {
        if (!selectedNote) {
            return;
        }

        router.post(
            NoteController.update(),
            {
                noteUid: selectedNote.uid,
                title: selectedNote.title,
                content: noteContent
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                    progressDialog.open();
                    progressDialog.state.title = 'Saving note';
                },
                onError: () => {
                    toast.error('Failed to save note');
                },
                onFinish: () => {
                    setTimeout(() => {
                        progressDialog.close();
                    }, 1000);
                }
            }
        );
    }

    // endregion

    // region --- Rename Note ------------------------------------------------------------------------------------------
    function renameNote() {
        const uid = renameNoteDialog.target?.uid;

        if (!uid) {
            return;
        }

        if (!renameNoteDialog.state.name.trim()) {
            toast.error('Name cannot be empty');

            return;
        }

        if (renameNoteDialog.state.name === renameNoteDialog.state.newName) {
            renameNoteDialog.close();

            return;
        }

        router.post(
            NoteController.update(),
            {
                noteUid: uid,
                title: renameNoteDialog.state.newName
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                    loading.startLoading('Renaming note');
                },
                onSuccess: () => {
                    resetSelection();
                    loading.finishLoading(1000, () => renameNoteDialog.close());
                },
                onError: () => {
                    loading.finishLoading(1000, () => toast.error('Failed to rename note'));
                }
            }
        );
    }

    // endregion

    // region --- Delete Note ------------------------------------------------------------------------------------------
    function deleteNote() {
        const uid = deleteNoteDialog.target?.uid;

        if (!uid) {
            return;
        }

        router.post(
            NoteController.delete(),
            {
                noteUid: uid
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                    loading.startLoading('Deleting note');
                },
                onSuccess: () => {
                    resetSelection();
                    loading.finishLoading(1000, () => deleteNoteDialog.close());
                },
                onError: () => {
                    loading.finishLoading(1000, () => toast.error('Failed to delete note'));
                },
                onFinish: () => {
                    setTimeout(() => {
                        progressDialog.close();
                    }, 1000);
                }
            }
        );
    }

    // endregion


</script>

<AppLayout>

    <!-- Content -->
    <div
        class="w-full grow min-h-0 flex flex-row"
        role="presentation"
        onclick={resetSelection}
    >

        <!-- Sidebar: Notes -->
        <Sidebar.Content class="border-r">
            <Sidebar.Group>

                <!-- Selected Category -->
                <Sidebar.GroupLabel>{selectedCategory.name}</Sidebar.GroupLabel>

                <!-- Note -->
                <Sidebar.Menu>
                    {#each selectedCategory.items as item (item.uid)}
                        <Sidebar.MenuItem>
                            <Sidebar.MenuButton variant={selectedNote?.uid === item.uid ? 'default' : 'ghost'}>
                                {#snippet child({ props })}
                                    <Link href={item.url} {...props}>
                                        <NotebookIcon class="size-4" />
                                        {item.name}
                                    </Link>
                                {/snippet}
                            </Sidebar.MenuButton>
                        </Sidebar.MenuItem>
                    {/each}
                </Sidebar.Menu>
            </Sidebar.Group>
        </Sidebar.Content>

        <!-- Content: Note Editor -->
        <Card.Content class="grow p-6">
            {#if !selectedNote}
                <!-- Select a note -->
                <Empty.Root>
                    <Empty.Header>
                        <Empty.Media>
                            <NotebookIcon />
                        </Empty.Media>
                        <Empty.Title>Select a Note</Empty.Title>
                    </Empty.Header>
                </Empty.Root>
            {:else}
                <!-- Note -->
                <textarea
                    bind:value={noteContent}
                    class="w-full h-full resize-none bg-transparent font-mono text-sm focus:outline-none"
                    placeholder="Write your note in markdown..."
                    spellcheck="true"
                ></textarea>
            {/if}
        </Card.Content>
    </div>

    <!-- Bottom Bar -->
    <BottomBar>

        <!-- Categories -->
        <CategoriesButtonGroup module="notes" categories={categories} selectedCategory={selectedCategory} />

        <!-- New Note -->
        <Button variant="secondary" onclick={() => newNoteDialog.open()}>
            <PlusIcon />
        </Button>

        <!-- Rename Note -->
        <Button variant="secondary"
                onclick={() => renameNoteDialog.open(selectedNote, { name: selectedNote?.title, newName: selectedNote?.title })}>
            <PencilIcon />
        </Button>

        <!-- Delete Note -->
        <Button variant="secondary" onclick={() => deleteNoteDialog.open(selectedNote)}>
            <Trash2Icon />
        </Button>
    </BottomBar>
</AppLayout>

<!-- Progress Dialog -->
<ProgressDialog
    title={progressDialog.state.title}
    isOpen={progressDialog.isOpen}
    itemsProcessed={progressDialog.state.itemsProcessed}
    itemsTotal={progressDialog.state.itemsTotal}
    currentProgressPercentage={progressDialog.state.currentProgressPercentage}
/>

<!-- New Note -->
<Dialog.Root bind:open={newNoteDialog.isOpen}>
    <Dialog.Content withLoading>
        <Dialog.Header>
            <Dialog.Title>New Note</Dialog.Title>
        </Dialog.Header>

        <Dialog.Body>

            <!-- Title -->
            <Form.InputBlock>
                <Label for="newNoteTitle">Title</Label>
                <Input
                    bind:value={newNoteDialog.state.name}
                    id="newNoteTitle"
                    name="title"
                    placeholder="Note title"
                    autofocus
                    onfocus={(e) => e.currentTarget.select()}
                    onkeydown={(e) => e.key === 'Enter' && createNewNote()}
                />
            </Form.InputBlock>
        </Dialog.Body>

        <Dialog.Footer>

            <!-- Create -->
            <Button onclick={() => createNewNote()}>Create</Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>

<!-- Rename Note -->
<Dialog.Root bind:open={renameNoteDialog.isOpen}>
    <Dialog.Content withLoading>
        <Dialog.Header>
            <Dialog.Title>Rename "{renameNoteDialog.target?.name ?? ''}"</Dialog.Title>
        </Dialog.Header>

        <Dialog.Body>

            <!-- Title -->
            <Form.InputBlock>
                <Label for="renameNoteTitle">Title</Label>
                <Input
                    bind:value={renameNoteDialog.state.newName}
                    id="renameNoteTitle"
                    name="title"
                    placeholder="Note title"
                    autofocus
                    onfocus={(e) => e.currentTarget.select()}
                    onkeydown={(e) => e.key === 'Enter' && renameNote()}
                />
            </Form.InputBlock>
        </Dialog.Body>

        <Dialog.Footer>

            <!-- Save -->
            <Button onclick={() => renameNote()}>Save</Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>

<!-- Delete Note -->
<Dialog.Root bind:open={deleteNoteDialog.isOpen}>
    <Dialog.Content withLoading>
        <Dialog.Header>
            <Dialog.Title>Delete "{deleteNoteDialog.target?.name ?? ''}"?</Dialog.Title>
            <Dialog.Description>This action cannot be undone.</Dialog.Description>
        </Dialog.Header>

        <Dialog.Footer>

            <!-- Delete -->
            <Button variant="destructive" onclick={() => deleteNote()}>Delete</Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>

