<script lang="ts">

    void [BoldIcon, Heading1Icon, Heading2Icon, ItalicIcon, ListIcon, ListOrderedIcon, MinusIcon, NotebookIcon, PencilIcon, PlusIcon, TableIcon, Trash2Icon, UnderlineIcon, ContextMenu, Dialog, Form];

    import { router } from '@inertiajs/svelte';
    import BoldIcon from '@lucide/svelte/icons/bold';
    import CheckSquareIcon from '@lucide/svelte/icons/check-square';
    import FolderIcon from '@lucide/svelte/icons/folder';
    import Heading1Icon from '@lucide/svelte/icons/heading-1';
    import Heading2Icon from '@lucide/svelte/icons/heading-2';
    import ItalicIcon from '@lucide/svelte/icons/italic';
    import ListIcon from '@lucide/svelte/icons/list';
    import ListOrderedIcon from '@lucide/svelte/icons/list-ordered';
    import MinusIcon from '@lucide/svelte/icons/minus';
    import NotebookIcon from '@lucide/svelte/icons/notebook';
    import PencilIcon from '@lucide/svelte/icons/pencil';
    import PlusIcon from '@lucide/svelte/icons/plus';
    import TableIcon from '@lucide/svelte/icons/table';
    import Trash2Icon from '@lucide/svelte/icons/trash-2';
    import UnderlineIcon from '@lucide/svelte/icons/underline';
    import { Editor } from '@tiptap/core';
    import Image from '@tiptap/extension-image';
    import TiptapLink from '@tiptap/extension-link';
    import { Table } from '@tiptap/extension-table';
    import { TableCell } from '@tiptap/extension-table-cell';
    import { TableHeader } from '@tiptap/extension-table-header';
    import { TableRow } from '@tiptap/extension-table-row';
    import TaskItem from '@tiptap/extension-task-item';
    import TaskList from '@tiptap/extension-task-list';
    import Typography from '@tiptap/extension-typography';
    import Underline from '@tiptap/extension-underline';
    import StarterKit from '@tiptap/starter-kit';
    import { toast } from 'svelte-sonner';

    import NoteController from '@/actions/App/Http/Controllers/NoteController';
    import Content from '@/components/Content.svelte';
    import Empty from '@/components/Empty.svelte';
    import ProgressDialog from '@/components/ProgressDialog.svelte';
    import Sidebar from '@/components/Sidebar.svelte';
    import SidebarItemAlt from '@/components/SidebarItemAlt.svelte';
    import { Button } from '@/components/ui/button';
    import * as ContextMenu from '@/components/ui/context-menu';
    import * as Dialog from '@/components/ui/dialog';
    import * as Form from '@/components/ui/form';
    import { Input } from '@/components/ui/input';
    import { Label } from '@/components/ui/label';
    import AppLayout from '@/layouts/AppLayout.svelte';
    import { setupKeyboardNavigation } from '@/lib/stores/keyboardNavigation';
    import { resetSelection } from '@/lib/stores/selection';
    import type { Categories } from '@/lib/types/categories';
    import type { SidebarItem } from '@/lib/types/files';
    import type { NoteItem } from '@/lib/types/notes';
    import { createDialog } from '@/lib/utils/dialog.svelte';

    // Props
    interface Props {
        sidebarItems: SidebarItem[];
        selectedCategory: Categories | null;
        selectedNote: NoteItem | null;
    }

    let { sidebarItems, selectedCategory, selectedNote }: Props = $props();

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
                if (selectedNote) deleteNoteDialog.open(selectedNote);
            },
            onSelectAll: () => {
                editor?.chain().focus().selectAll().run();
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
                    newNoteDialog.close();

                    progressDialog.open();
                    progressDialog.state.title = 'Creating note';
                },
                onSuccess: () => {
                    resetSelection();
                },
                onError: () => {
                    toast.error('Failed to create note');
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

    // region --- Save Note --------------------------------------------------------------------------------------------
    async function saveNote() {
        if (!selectedNote || !editor) return;

        router.post(
            NoteController.update(),
            {
                noteUid: selectedNote.uid,
                title: selectedNote.title,
                content: editor.getHTML()
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                },
                onSuccess: () => {
                    toast.success('Note saved');
                },
                onError: () => {
                    toast.error('Failed to save note');
                },
                onFinish: () => {
                }
            }
        );
    }

    // endregion

    // region --- Rename Note ------------------------------------------------------------------------------------------
    function renameNote() {
        const uid = renameNoteDialog.target?.uid;
        if (!uid) return;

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
                    renameNoteDialog.close();

                    progressDialog.open();
                    progressDialog.state.title = 'Renaming note';
                },
                onSuccess: () => {
                    resetSelection();
                },
                onError: () => {
                    toast.error('Failed to rename note');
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

    // region --- Delete Note ------------------------------------------------------------------------------------------
    function deleteNote() {
        const uid = deleteNoteDialog.target?.uid;
        if (!uid) return;

        const wasSelected = selectedNote?.uid === uid;

        router.post(
            NoteController.delete(),
            {
                noteUid: uid
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                    deleteNoteDialog.close();

                    progressDialog.open();
                    progressDialog.state.title = 'Deleting note';
                },
                onSuccess: () => {
                    if (wasSelected) {
                        router.visit(NoteController.index());
                    }
                },
                onError: () => {
                    toast.error('Failed to delete note');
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

    // region --- Editor -----------------------------------------------------------------------------------------------
    let editorElement = $state<HTMLDivElement | null>(null);
    let editor = $state<Editor | null>(null);
    let currentNoteUid = $state<string | null>(null);

    $effect(() => {
        const el = editorElement;
        const note = selectedNote;

        if (!el || !note) {
            if (editor) {
                editor.destroy();
                editor = null;
                currentNoteUid = null;
            }
            return;
        }

        const ed = new Editor({
            element: el,
            extensions: [
                StarterKit,
                Underline,
                Typography,
                Image.configure({ inline: false, allowBase64: true }),
                Table.configure({ resizable: true }),
                TableRow,
                TableHeader,
                TableCell,
                TaskList,
                TaskItem.configure({ nested: true }),
                TiptapLink.configure({ openOnClick: false, autolink: true })
            ],
            content: note.content ?? '',
            editorProps: {
                attributes: {
                    spellcheck: 'true'
                },
                handlePaste(view, event) {
                    const items = event.clipboardData?.items;
                    if (!items) return false;
                    for (const item of items) {
                        if (item.type.startsWith('image/')) {
                            event.preventDefault();
                            const file = item.getAsFile();
                            if (!file) return false;
                            const reader = new FileReader();
                            reader.onload = () => {
                                const src = reader.result as string;
                                ed.chain().focus().setImage({ src }).run();
                            };
                            reader.readAsDataURL(file);
                            return true;
                        }
                    }
                    return false;
                }
            }
        });

        editor = ed;
        currentNoteUid = note.uid;

        return () => {
            ed.destroy();
            editor = null;
            currentNoteUid = null;
        };
    });

    $effect(() => {
        if (editor && selectedNote && selectedNote.uid !== currentNoteUid) {
            editor.commands.setContent(selectedNote.content ?? '');
            currentNoteUid = selectedNote.uid;
        }
    });

    // endregion

</script>

<AppLayout>

    <!-- Sidebar -->
    <Sidebar
        title="Notes"
        module="notes"
        direction="left"
        items={sidebarItems}
        selectedUid={selectedNote?.uid ?? selectedCategory?.uid}
    >
        {#each sidebarItems as sidebarItem (sidebarItem.uid)}
            <SidebarItemAlt
                item={sidebarItem}
                selectedUid={selectedNote?.uid ?? selectedCategory?.uid}
                isSelected={sidebarItem.uid === selectedNote?.uid}
                onRename={(item) => renameNoteDialog.open(item, { name: item.name, newName: item.name })}
                onDelete={(item) => deleteNoteDialog.open(item)}
            />
        {/each}
    </Sidebar>

    <!-- Content -->
    <ContextMenu.Root>
        <ContextMenu.Trigger onclick={resetSelection} class="h-full w-full relative">

            <Content class="overflow-y-auto flex-grow min-h-0 rounded-bl-4xl">
                {#if !selectedNote}

                    <!-- Empty State -->
                    <Empty icon={FolderIcon} title="No Note Selected" description="Time to dive into your thoughts" />
                {:else}

                    <!-- Toolbar -->
                    {#if editor}
                        {@const ed = editor}
                        <div
                            class="flex flex-wrap items-center gap-1 px-2 border-b border-border h-12  bg-card">

                            <!-- Bold -->
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                onmousedown={(e) => e.preventDefault()}
                                data-active={ed.isActive('bold')}
                                onclick={() => ed.chain().focus().toggleBold().run()}
                                aria-label="Bold"
                            >
                                <BoldIcon size={16} />
                            </Button>

                            <!-- Italic -->
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                onmousedown={(e) => e.preventDefault()}
                                data-active={ed.isActive('italic')}
                                onclick={() => ed.chain().focus().toggleItalic().run()}
                                aria-label="Italic"
                            >
                                <ItalicIcon size={16} />
                            </Button>

                            <!-- Underline -->
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                onmousedown={(e) => e.preventDefault()}
                                data-active={ed.isActive('underline')}
                                onclick={() => ed.chain().focus().toggleUnderline().run()}
                                aria-label="Underline"
                            >
                                <UnderlineIcon size={16} />
                            </Button>

                            <!-- Divider -->
                            <span class="w-px h-6 bg-border mx-1"></span>

                            <!-- Heading 1 -->
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                onmousedown={(e) => e.preventDefault()}
                                data-active={ed.isActive('heading', { level: 1 })}
                                onclick={() => ed.chain().focus().toggleHeading({ level: 1 }).run()}
                                aria-label="Heading 1"
                            >
                                <Heading1Icon size={16} />
                            </Button>

                            <!-- Heading 2 -->
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                onmousedown={(e) => e.preventDefault()}
                                data-active={ed.isActive('heading', { level: 2 })}
                                onclick={() => ed.chain().focus().toggleHeading({ level: 2 }).run()}
                                aria-label="Heading 2"
                            >
                                <Heading2Icon size={16} />
                            </Button>

                            <!-- Divider -->
                            <span class="w-px h-6 bg-border mx-1"></span>

                            <!-- Bullet List -->
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                onmousedown={(e) => e.preventDefault()}
                                data-active={ed.isActive('bulletList')}
                                onclick={() => ed.chain().focus().toggleBulletList().run()}
                                aria-label="Bullet list"
                            >
                                <ListIcon size={16} />
                            </Button>

                            <!-- Ordered List -->
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                onmousedown={(e) => e.preventDefault()}
                                data-active={ed.isActive('orderedList')}
                                onclick={() => ed.chain().focus().toggleOrderedList().run()}
                                aria-label="Ordered list"
                            >
                                <ListOrderedIcon size={16} />
                            </Button>

                            <!-- Task List -->
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                onmousedown={(e) => e.preventDefault()}
                                data-active={ed.isActive('taskList')}
                                onclick={() => ed.chain().focus().toggleTaskList().run()}
                                aria-label="Task list"
                            >
                                <CheckSquareIcon size={16} />
                            </Button>

                            <!-- Divider -->
                            <span class="w-px h-6 bg-border mx-1"></span>

                            <!-- Insert Table -->
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                onmousedown={(e) => e.preventDefault()}
                                onclick={() =>
                                    ed.chain().focus().selectTextblockEnd().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
                                aria-label="Insert table"
                            >
                                <TableIcon size={16} />
                            </Button>

                            <!-- Divider -->
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                onmousedown={(e) => e.preventDefault()}
                                onclick={() => ed.chain().focus().setHorizontalRule().run()}
                                aria-label="Divider"
                            >
                                <MinusIcon size={16} />
                            </Button>
                        </div>
                    {/if}

                    <!-- Editor -->
                    <div class="flex-1 min-h-0 overflow-y-auto p-4 cursor-text"
                         role="presentation"
                         onkeydown={() => {}}
                         onclick={() => editor?.commands.focus('end')}>
                        <div bind:this={editorElement} class="prose prose-sm max-w-none h-full"></div>
                    </div>
                {/if}
            </Content>
        </ContextMenu.Trigger>

        <ContextMenu.Content>
            <ContextMenu.Group>
                {#if !selectedNote}

                    <!-- Note -->
                    <ContextMenu.Item disabled>
                        <NotebookIcon size={16} />
                        Notes
                    </ContextMenu.Item>

                    <!-- Separator -->
                    <ContextMenu.Separator />

                    <!-- Add Note -->
                    <ContextMenu.Item onclick={() => newNoteDialog.open()}>
                        <PlusIcon size={16} />
                        Add Note
                    </ContextMenu.Item>
                {:else}

                    <!-- Note -->
                    <ContextMenu.Item disabled>
                        <NotebookIcon size={16} />
                        {selectedNote?.title}
                    </ContextMenu.Item>

                    <!-- Separator -->
                    <ContextMenu.Separator />

                    <!-- Rename Note -->
                    <ContextMenu.Item
                        onclick={() => renameNoteDialog.open(selectedNote, { name: selectedNote?.title, newName: selectedNote?.title })}
                    >
                        <PencilIcon size={16} />
                        Rename
                    </ContextMenu.Item>

                    <!-- Delete Note -->
                    <ContextMenu.Item onclick={() => deleteNoteDialog.open(selectedNote)}>
                        <Trash2Icon size={16} />
                        Delete
                    </ContextMenu.Item>
                {/if}
            </ContextMenu.Group>
        </ContextMenu.Content>
    </ContextMenu.Root>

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
        <Dialog.Content>
            <Dialog.Header>
                <Dialog.Title>New Note</Dialog.Title>
            </Dialog.Header>

            <Form.Container>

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
                        onkeydown={(e) => {
                            if (e.key === 'Enter') createNewNote();
                        }}
                    />
                </Form.InputBlock>
            </Form.Container>

            <Dialog.Footer>

                <!-- Cancel -->
                <Button variant="ghost" onclick={() => newNoteDialog.close()}>Cancel</Button>

                <!-- Create -->
                <Button onclick={() => createNewNote()}>Create</Button>
            </Dialog.Footer>
        </Dialog.Content>
    </Dialog.Root>

    <!-- Rename Note -->
    <Dialog.Root bind:open={renameNoteDialog.isOpen}>
        <Dialog.Content>
            <Dialog.Header>
                <Dialog.Title>Rename {renameNoteDialog.target?.name ?? ''}</Dialog.Title>
            </Dialog.Header>

            <Form.Container>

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
                        onkeydown={(e) => {
                            if (e.key === 'Enter') renameNote();
                        }}
                    />
                </Form.InputBlock>
            </Form.Container>

            <Dialog.Footer>

                <!-- Cancel -->
                <Button variant="ghost" onclick={() => renameNoteDialog.close()}>Cancel</Button>

                <!-- Save -->
                <Button onclick={() => renameNote()}>Save</Button>
            </Dialog.Footer>
        </Dialog.Content>
    </Dialog.Root>

    <!-- Delete Note -->
    <Dialog.Root bind:open={deleteNoteDialog.isOpen}>
        <Dialog.Content>
            <Dialog.Header>
                <Dialog.Title>Delete {deleteNoteDialog.target?.name ?? ''}</Dialog.Title>
                <Dialog.Description>This action cannot be undone.</Dialog.Description>
            </Dialog.Header>

            <Dialog.Footer>

                <!-- Cancel -->
                <Button variant="ghost" onclick={() => deleteNoteDialog.close()}>Cancel</Button>

                <!-- Delete -->
                <Button variant="destructive" onclick={() => deleteNote()}>Delete</Button>
            </Dialog.Footer>
        </Dialog.Content>
    </Dialog.Root>
</AppLayout>

<style>
    :global(.ProseMirror) {
        min-height: 100%;
        outline: none;
        line-height: 2;
        color: hsl(var(--foreground));
    }

    :global(.ProseMirror p.is-editor-empty:first-child::before) {
        color: hsl(var(--muted-foreground));
        content: attr(data-placeholder);
        float: left;
        height: 0;
        pointer-events: none;
    }

    :global(.ProseMirror table) {
        border-collapse: collapse;
        margin: 1rem 0;
    }

    :global(.ProseMirror td),
    :global(.ProseMirror th) {
        border: 1px solid var(--border) !important;
        padding: 0.5rem 0.75rem !important;
        min-width: 100px !important;
        vertical-align: top !important;
    }

    :global(.ProseMirror th) {
        background-color: var(--muted) !important;
        font-weight: 600;
    }

    :global(.ProseMirror ul[data-type='taskList']) {
        list-style: none;
        padding: 0;
    }

    :global(.ProseMirror ul[data-type='taskList'] li) {
        display: flex;
        align-items: flex-start;
        gap: 0.5rem;
    }

    :global(.ProseMirror ul[data-type='taskList'] li input) {
        margin-top: 0.3rem;
        cursor: pointer;
    }

    :global(.ProseMirror a) {
        color: hsl(var(--primary));
        text-decoration: underline;
        cursor: pointer;
    }

    :global(.ProseMirror hr) {
        border: none;
        border-top: 1px solid var(--border);
        margin: 1rem 0;
    }

    :global(.ProseMirror pre) {
        background: hsl(var(--muted));
        border-radius: 0.375rem;
        padding: 0.75rem 1rem;
        font-family: monospace;
        font-size: 0.875rem;
        overflow-x: auto;
    }

    :global(.ProseMirror code) {
        background: hsl(var(--muted));
        border-radius: 0.25rem;
        padding: 0.125rem 0.25rem;
        font-family: monospace;
        font-size: 0.875rem;
    }

    :global([data-active='true']) {
        background-color: hsl(var(--accent));
    }
</style>
