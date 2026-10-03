<script lang="ts">
    void [PencilIcon, PlusIcon, Trash2Icon, UsersIcon, Avatar, Card, ContextMenu, Detail, Dialog, Empty, Form, Table];

    import { router } from '@inertiajs/svelte';
    import PencilIcon from '@lucide/svelte/icons/pencil';
    import PlusIcon from '@lucide/svelte/icons/plus';
    import Trash2Icon from '@lucide/svelte/icons/trash-2';
    import UserIcon from '@lucide/svelte/icons/user';
    import UsersIcon from '@lucide/svelte/icons/users';
    import { get } from 'svelte/store';
    import { toast } from 'svelte-sonner';
    import { loading } from '$lib/stores/loading.svelte';
    import ContactController from '@/actions/App/Http/Controllers/ContactController';
    import AppLayout from '@/components/AppLayout.svelte';
    import CategoriesButtonGroup from '@/components/CategoriesButtonGroup.svelte';
    import ItemsCount from '@/components/ItemsCount.svelte';
    import NoResultsFound from '@/components/NoResultsFound.svelte';
    import ProgressDialog from '@/components/ProgressDialog.svelte';
    import * as Avatar from '@/components/ui/avatar';
    import { Button } from '@/components/ui/button';
    import * as Card from '@/components/ui/card';
    import * as ContextMenu from '@/components/ui/context-menu';
    import * as Detail from '@/components/ui/detail';
    import * as Dialog from '@/components/ui/dialog';
    import * as Empty from '@/components/ui/empty';
    import * as Form from '@/components/ui/form';
    import { Input } from '@/components/ui/input';
    import { Label } from '@/components/ui/label';
    import * as Table from '@/components/ui/table';
    import { Textarea } from '@/components/ui/textarea';
    import { setupKeyboardNavigation } from '@/lib/stores/keyboardNavigation';
    import { searchStore } from '@/lib/stores/search';
    import {
        selected,
        lastSelected,
        resetSelection
    } from '@/lib/stores/selection';
    import type { Category } from '@/lib/types/categories';
    import type { Contact } from '@/lib/types/contacts';
    import { createDialog } from '@/lib/utils/dialog.svelte';
    import { navigateTableItems } from '@/lib/utils/navigation';
    import * as Sidebar from '@/components/ui/sidebar';
    import { Badge } from '@/components/ui/badge';
    import LockIcon from '@lucide/svelte/icons/lock';
    import BottomBar from '@/components/BottomBar.svelte';

    import Card from '@/components/Card.svelte';
    import CardHeader from '@/components/CardHeader.svelte';

    // Props
    interface Props {
        categories: Category[];
        selectedCategory: Category;
        selectedContact: Contact | null;
        contacts: Contact[];
    }

    let { categories, selectedCategory, selectedContact, contacts }: Props =
        $props();

    let filteredContacts = $derived(
        !$searchStore.query.trim() || !$searchStore.isVisible
            ? contacts
            : contacts.filter((item: Contact) =>
                item.fullName
                    ?.toLowerCase()
                    .includes($searchStore.query.toLowerCase().trim())
            )
    );

    let selectableItemsUids = $derived(
        contacts.map((item: Contact) => item.uid)
    );

    // region --- Dialogs ----------------------------------------------------------------------------------------------
    let progressDialog = createDialog({
        title: '',
        itemsProcessed: 0,
        itemsTotal: 0,
        currentProgressPercentage: 0
    });

    let newContactDialog = createDialog({
        categoryUid: '',
        fullName: '',
        birthDate: '',
        emails: '',
        phoneNumbers: '',
        socials: '',
        origin: '',
        notes: '',
        photo: ''
    });
    let editContactDialog = createDialog({
        fullName: '',
        birthDate: '',
        emails: '',
        phoneNumbers: '',
        socials: '',
        origin: '',
        notes: '',
        photo: ''
    });
    let deleteContactDialog = createDialog();
    let deleteMultipleContactsDialog = createDialog();

    // endregion

    // region --- Navigation -------------------------------------------------------------------------------------------
    function handleNavigate(uid: string) {
        selected.set(new Set([uid]));
        lastSelected.set(uid);
        document
            .querySelector(`[data-item-uid="${uid}"]`)
            ?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
    }

    function selectContact(item: Contact) {
        router.visit(`/contacts/${item.uid}`, {
            preserveState: true,
            preserveScroll: true,
            only: ['selectedContact']
        });
    }

    $effect(() => {
        return setupKeyboardNavigation({
            onArrowUp: () => {
                navigateTableItems(
                    -1,
                    filteredContacts,
                    $lastSelected,
                    handleNavigate
                );
            },
            onArrowDown: () => {
                navigateTableItems(
                    1,
                    filteredContacts,
                    $lastSelected,
                    handleNavigate
                );
            },
            onEscape: () => {
                resetSelection();
            },
            onModBackspaceOrDelete: () => {
                if ($selected.size > 0) {
                    deleteMultipleContactsDialog.open();
                }
            },
            onSelectAll: () => {
                selected.set(
                    new Set(filteredContacts.map((item: Contact) => item.uid))
                );
            },
            onSave: () => {
                if (newContactDialog.isOpen) {
                    storeContact();
                } else if (editContactDialog.isOpen) {
                    updateContact();
                }
            },
            allowWhenDialogOpen: {
                onSave: () => true
            },
            allowInInput: {
                onSave: () => true
            }
        });
    });

    // endregion

    // region --- Store Contact -----------------------------------------------------------------------------------------
    function storeContact() {
        if (!newContactDialog.state.fullName.trim()) {
            toast.error('Full name cannot be empty');

            return;
        }

        const formData = new FormData();
        formData.append('categoryUid', selectedCategory?.uid || '');
        formData.append('fullName', newContactDialog.state.fullName);
        formData.append('birthDate', newContactDialog.state.birthDate);
        formData.append('origin', newContactDialog.state.origin);
        formData.append('notes', newContactDialog.state.notes);

        const emails = newContactDialog.state.emails
            .split(',')
            .map((s: string) => s.trim())
            .filter(Boolean);
        const phoneNumbers = newContactDialog.state.phoneNumbers
            .split(',')
            .map((s: string) => s.trim())
            .filter(Boolean);
        const socials = newContactDialog.state.socials
            .split(',')
            .map((s: string) => s.trim())
            .filter(Boolean);

        emails.forEach((email: string) => formData.append('emails[]', email));
        phoneNumbers.forEach((phone: string) =>
            formData.append('phoneNumbers[]', phone)
        );
        socials.forEach((social: string) =>
            formData.append('socials[]', social)
        );

        const photoInput = document.getElementById(
            'addPhoto'
        ) as HTMLInputElement;

        if (photoInput?.files?.[0]) {
            formData.append('photo', photoInput.files[0]);
        }

        router.post(ContactController.store(), formData, {
            preserveState: true,
            preserveScroll: true,
            onStart: () => {
                loading.startLoading('Creating contact');
            },
            onSuccess: () => {
                resetSelection();
                loading.finishLoading(3000, () => newContactDialog.close());
            },
            onError: (error) => {
                loading.finishLoading(1000, () => toast.error(error.message));
            },
            onFinish: () => {
                setTimeout(() => {
                    progressDialog.close();
                }, 1000);
            }
        });
    }

    // endregion

    // region --- Update Contact ----------------------------------------------------------------------------------------
    function showPhotoPreview(
        event: Event,
        dialog: typeof newContactDialog | typeof editContactDialog
    ) {
        const file = (event.target as HTMLInputElement).files?.[0];

        if (!file) {
            return;
        }

        const reader = new FileReader();
        reader.onload = (e: ProgressEvent<FileReader>) => {
            const result = e.target?.result;

            if (typeof result === 'string') {
                dialog.state.photo = result;
            }
        };
        reader.readAsDataURL(file);
    }

    function updateContact() {
        const contactUid = editContactDialog.target?.uid;

        if (!contactUid) {
            return;
        }

        const formData = new FormData();
        formData.append('contactUid', contactUid);
        formData.append('fullName', editContactDialog.state.fullName);
        formData.append('birthDate', editContactDialog.state.birthDate);
        formData.append('origin', editContactDialog.state.origin);
        formData.append('notes', editContactDialog.state.notes);

        const emails = editContactDialog.state.emails
            .split(',')
            .map((s: string) => s.trim())
            .filter(Boolean);
        const phoneNumbers = editContactDialog.state.phoneNumbers
            .split(',')
            .map((s: string) => s.trim())
            .filter(Boolean);
        const socials = editContactDialog.state.socials
            .split(',')
            .map((s: string) => s.trim())
            .filter(Boolean);

        emails.forEach((email: string) => formData.append('emails[]', email));
        phoneNumbers.forEach((phone: string) =>
            formData.append('phoneNumbers[]', phone)
        );
        socials.forEach((social: string) =>
            formData.append('socials[]', social)
        );

        const photoInput = document.getElementById(
            'editContactPhoto'
        ) as HTMLInputElement;

        if (photoInput?.files?.[0]) {
            formData.append('photo', photoInput.files[0]);
        }

        router.post(ContactController.update(), formData, {
            preserveState: true,
            preserveScroll: true,
            onStart: () => {
                loading.startLoading('Updating contact');
            },
            onSuccess: () => {
                resetSelection();
                loading.finishLoading(3000, () => editContactDialog.close());
            },
            onError: (error) => {
                loading.finishLoading(1000, () => toast.error(error.message));
            }
        });
    }

    // endregion

    // region --- Move Contact ------------------------------------------------------------------------------------------
    async function moveContact(uid: string, targetUid: string | null) {
        let uids = Array.from(get(selected));

        if (uids.length === 0 && uid) {
            uids = [uid];
        }

        if (uids.length === 0) {
            return;
        }

        let failCount = 0;

        progressDialog.open();
        progressDialog.state.title = 'Moving contacts';

        for (const itemUid of uids) {
            await new Promise((resolve) => {
                router.post(
                    ContactController.move(),
                    {
                        contactUid: itemUid,
                        targetCategoryUid: targetUid || ''
                    },
                    {
                        preserveState: true,
                        preserveScroll: true,
                        onError: (error) => {
                            failCount++;
                            toast.error(error.message);
                        },
                        onFinish: () => {
                            resolve(null);
                        }
                    }
                );
            });
        }

        selected.set(new Set());
        lastSelected.set(null);

        setTimeout(() => {
            progressDialog.close();

            if (failCount > 0) {
                toast.error(
                    `${failCount} item${failCount > 1 ? 's' : ''} failed to move`
                );
            }
        }, 1000);
    }

    // endregion

    // region --- Delete Contact ----------------------------------------------------------------------------------------
    async function deleteContact(contactUid?: string): Promise<void> {
        const uid = contactUid ?? deleteContactDialog.target?.uid;

        if (!uid) {
            return;
        }

        router.post(
            ContactController.delete(),
            {
                contactUid: uid
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                    loading.startLoading('Deleting contact');
                },
                onSuccess: () => {
                    resetSelection();
                    loading.finishLoading(1000, () =>
                        deleteContactDialog.close()
                    );
                },
                onError: (error) => {
                    loading.finishLoading(1000, () =>
                        toast.error(error.message)
                    );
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

    // region --- Delete Multiple Contacts -------------------------------------------------------------------------------
    async function deleteMultipleContacts(): Promise<void> {
        let uids = Array.from(get(selected));

        if (uids.length === 0) {
            return;
        }

        let failCount = 0;

        loading.startLoading('Deleting contacts');
        loading.hold();

        for (const uid of uids) {
            await new Promise((resolve) => {
                router.post(
                    ContactController.delete(),
                    {
                        contactUid: uid
                    },
                    {
                        preserveState: true,
                        preserveScroll: true,
                        onError: (error) => {
                            failCount++;
                            toast.error(error.message);
                        },
                        onFinish: () => {
                            resolve(null);
                        }
                    }
                );
            });
        }

        loading.finishLoading(1000, () => {
            resetSelection();
            deleteMultipleContactsDialog.close();

            if (failCount > 0) {
                toast.error(
                    `${failCount} contact${failCount > 1 ? 's' : ''} failed to delete`
                );
            }
        });
    }

    // endregion
</script>

<AppLayout>
    <!-- Card -->
    <div
        class="w-full grow min-h-0 flex flex-row"
        role="presentation"
        onclick={resetSelection}
    >
        <!-- Content: List of Contacts -->
        <Card.Content class="grow p-6">
            <!-- Contacts -->
            {#if contacts.length}
                {#if filteredContacts.length}
                    <Table.Root>
                        <Table.Header>
                            <Table.Row>
                                <Table.Head>Name</Table.Head>
                            </Table.Row>
                        </Table.Header>

                        <Table.Body>
                            {#each filteredContacts as contact (`contacts-${contact.uid}}`)}
                                <ContextMenu.Root>
                                    <ContextMenu.Trigger class="contents">
                                        <Table.Row
                                            data-item
                                            data-item-uid={contact.uid}
                                            selectableItem={{
                                                uid: contact.uid,
                                                items: selectableItemsUids,
                                            }}
                                            isSelected={$selected.has(
                                                contact.uid,
                                            )}
                                            draggableItem={contact}
                                            onclick={() =>
                                                selectContact(contact)}
                                        >
                                            <!-- Name  -->
                                            <Table.Cell>
                                                <div
                                                    class="flex items-center gap-4"
                                                >
                                                    <Avatar.Root mini>
                                                        <Avatar.Image
                                                            src={contact.thumbUrl}
                                                            alt={contact.fullName}
                                                        />
                                                        <Avatar.Fallback>
                                                            <UserIcon />
                                                        </Avatar.Fallback>
                                                    </Avatar.Root>

                                                    <p
                                                        class="truncate text-ellipsis"
                                                    >
                                                        {contact.fullName}
                                                    </p>
                                                </div>
                                            </Table.Cell>
                                        </Table.Row>
                                    </ContextMenu.Trigger>

                                    <ContextMenu.Content>
                                        <!-- Contact Full Name -->
                                        <ContextMenu.Item disabled>
                                            <UserIcon />
                                            {contact.fullName}
                                        </ContextMenu.Item>

                                        <!-- Separator -->
                                        <ContextMenu.Separator />

                                        <!-- Edit -->
                                        <ContextMenu.Item
                                            onclick={() =>
                                                editContactDialog.open(
                                                    contact,
                                                    {
                                                        fullName:
                                                            contact.fullName ||
                                                            '',
                                                        origin:
                                                            contact.origin ||
                                                            '',
                                                        birthDate:
                                                            contact.birthDate ||
                                                            '',
                                                        emails:
                                                            contact.emails?.join(
                                                                ', ',
                                                            ) || '',
                                                        phoneNumbers:
                                                            contact.phoneNumbers?.join(
                                                                ', ',
                                                            ) || '',
                                                        socials:
                                                            contact.socials?.join(
                                                                ', ',
                                                            ) || '',
                                                        notes:
                                                            contact.notes || '',
                                                        photo:
                                                            contact.thumbUrl ||
                                                            '',
                                                    },
                                                )}
                                        >
                                            <PencilIcon />
                                            Edit
                                        </ContextMenu.Item>

                                        <!-- Delete Contact -->
                                        {#if $selected.size === 0 || $selected.size === 1}
                                            <ContextMenu.Item
                                                onclick={() =>
                                                    deleteContactDialog.open(
                                                        contact,
                                                    )}
                                            >
                                                <Trash2Icon />
                                                Delete
                                            </ContextMenu.Item>
                                        {:else}
                                            <!-- Delete Multiple Contacts -->
                                            <ContextMenu.Item
                                                onclick={() =>
                                                    deleteMultipleContactsDialog.open()}
                                            >
                                                <Trash2Icon />
                                                Delete ({$selected.size})
                                            </ContextMenu.Item>
                                        {/if}
                                    </ContextMenu.Content>
                                </ContextMenu.Root>
                            {/each}
                        </Table.Body>
                    </Table.Root>
                {:else}
                    <!-- No results found -->
                    <NoResultsFound />
                {/if}
            {:else}
                <!-- No Contacts Yet -->
                <Empty.Root>
                    <Empty.Header>
                        <Empty.Media>
                            <UsersIcon />
                        </Empty.Media>
                        <Empty.Title>No Contacts Yet</Empty.Title>
                    </Empty.Header>
                </Empty.Root>
            {/if}
        </Card.Content>

        <!-- Sidebar: Contact Info -->
        <Sidebar.Content class="border-l">
            {#if selectedContact}
                <Detail.Root>
                    <!-- Photo -->
                    <Detail.Preview
                        size="full"
                        aspectRatio="aspect-square"
                        src={selectedContact?.thumbUrl}
                        alt={selectedContact?.fullName}
                        backgroundIcon={UserIcon}
                    />

                    <!-- Full Name -->
                    <Detail.Block>
                        <Detail.Label>Full Name</Detail.Label>
                        <Detail.Value
                        >{selectedContact?.fullName || '-'}</Detail.Value
                        >
                    </Detail.Block>

                    <!-- Origin -->
                    <Detail.Block>
                        <Detail.Label>Origin</Detail.Label>
                        <Detail.Value
                        >{selectedContact?.origin || '-'}</Detail.Value
                        >
                    </Detail.Block>

                    <!-- Birth Date -->
                    <Detail.Block>
                        <Detail.Label>Birth Date</Detail.Label>
                        <Detail.Value
                        >{selectedContact?.birthDateFormatted ||
                        '-'}</Detail.Value
                        >
                    </Detail.Block>

                    <!-- Emails -->
                    <Detail.Block>
                        <Detail.Label>Emails</Detail.Label>
                        <Detail.Value
                        >{selectedContact?.emails
                            ? selectedContact?.emails?.join(', ')
                            : '-'}</Detail.Value
                        >
                    </Detail.Block>

                    <!-- Phone Numbers -->
                    <Detail.Block>
                        <Detail.Label>Phone Numbers</Detail.Label>
                        <Detail.Value
                        >{selectedContact?.phoneNumbers
                            ? selectedContact?.phoneNumbers?.join(', ')
                            : '-'}</Detail.Value
                        >
                    </Detail.Block>

                    <!-- Socials -->
                    <Detail.Block>
                        <Detail.Label>Socials</Detail.Label>
                        <Detail.Value
                        >{selectedContact?.socials
                            ? selectedContact?.socials?.join(', ')
                            : '-'}</Detail.Value
                        >
                    </Detail.Block>

                    <!-- Notes -->
                    <Detail.Block>
                        <Detail.Label>Notes</Detail.Label>
                        <Detail.Value
                        >{selectedContact?.notes || '-'}</Detail.Value
                        >
                    </Detail.Block>
                </Detail.Root>
            {:else}
                <div
                    class="text-muted grow min-h-0 h-full flex items-center justify-center"
                >
                    <span>Select a contact to view details</span>
                </div>
            {/if}
        </Sidebar.Content>
    </div>

    <!-- Bottom Bar -->
    <BottomBar>
        <!-- Categories -->
        <CategoriesButtonGroup
            module="contacts"
            {categories}
            {selectedCategory}
            onDrop={moveContact}
        />

        <!-- New Contact -->
        <Button variant="secondary" onclick={() => newContactDialog.open()}>
            <PlusIcon />
        </Button>

        <!-- Edit Contact -->
        {#if selectedContact}
            <Button
                variant="secondary"
                onclick={() =>
                    editContactDialog.open(selectedContact, {
                        fullName: selectedContact.fullName || '',
                        origin: selectedContact.origin || '',
                        birthDate: selectedContact.birthDate || '',
                        emails: selectedContact.emails?.join(', ') || '',
                        phoneNumbers:
                            selectedContact.phoneNumbers?.join(', ') || '',
                        socials: selectedContact.socials?.join(', ') || '',
                        notes: selectedContact.notes || '',
                        photo: selectedContact.thumbUrl || '',
                    })}
            >
                <PencilIcon />
            </Button>

            <!-- Delete Contact -->
            <Button
                variant="secondary"
                onclick={() => deleteContactDialog.open(selectedContact)}
            >
                <Trash2Icon />
            </Button>
        {/if}

        <!-- Items Count -->
        <ItemsCount count={filteredContacts.length} selected={$selected.size} />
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

<!-- New Contact -->
<Dialog.Root bind:open={newContactDialog.isOpen}>
    <Dialog.Content withLoading>
        <Dialog.Header>
            <Dialog.Title>New Contact</Dialog.Title>
        </Dialog.Header>

        <Dialog.Body>

            <!-- Full Name -->
            <Form.InputBlock>
                <Label for="new-contact-full-name">Full Name</Label>
                <Input
                    bind:value={newContactDialog.state.fullName}
                    id="new-contact-full-name"
                    name="fullName"
                    placeholder="Full Name"
                    onkeydown={(e) => e.key === 'Enter' && updateContact()}
                />
            </Form.InputBlock>

            <!-- Origin -->
            <Form.InputBlock>
                <Label for="new-contact-origin">Origin</Label>
                <Input
                    bind:value={newContactDialog.state.origin}
                    id="new-contact-origin"
                    name="origin"
                    placeholder="Enter origin"
                    onkeydown={(e) => e.key === 'Enter' && updateContact()}
                />
            </Form.InputBlock>

            <!-- Phone Numbers -->
            <Form.InputBlock>
                <Label for="new-contact-phone-numbers">Phone Numbers</Label>
                <Input
                    bind:value={newContactDialog.state.phoneNumbers}
                    id="new-contact-phone-numbers"
                    name="phoneNumbers"
                    placeholder="+1 234 567 8900, +1 555 0100"
                    onkeydown={(e) => e.key === 'Enter' && updateContact()}
                />
            </Form.InputBlock>
        </Dialog.Body>

        <Dialog.Footer>
            <!-- Create -->
            <Button onclick={() => storeContact()}>Create</Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>

<!-- Edit Contact -->
<Dialog.Root bind:open={editContactDialog.isOpen}>
    <Dialog.Content withLoading>
        <Dialog.Header>
            <Dialog.Title
            >Edit "{editContactDialog.target?.fullName || ''}"
            </Dialog.Title
            >
        </Dialog.Header>

        <Dialog.Body>

            <!-- Full Name -->
            <Form.InputBlock>
                <Label for="edit-contact-full-name">Full Name</Label>
                <Input
                    bind:value={editContactDialog.state.fullName}
                    id="edit-contact-full-name"
                    name="fullName"
                    placeholder="Full name"
                    onkeydown={(e) => e.key === 'Enter' && updateContact()}
                />
            </Form.InputBlock>

            <!-- Origin -->
            <Form.InputBlock>
                <Label for="edit-contact-origin">Origin</Label>
                <Input
                    bind:value={editContactDialog.state.origin}
                    id="edit-contact-origin"
                    name="origin"
                    placeholder="Enter origin"
                    onkeydown={(e) => e.key === 'Enter' && updateContact()}
                />
            </Form.InputBlock>

            <!-- Phone Numbers -->
            <Form.InputBlock>
                <Label for="edit-contact-phone-numbers">Phone Numbers</Label>
                <Input
                    bind:value={editContactDialog.state.phoneNumbers}
                    id="edit-contact-phone-numbers"
                    name="phoneNumbers"
                    placeholder="+1 234 567 8900, +1 555 0100"
                    onkeydown={(e) => e.key === 'Enter' && updateContact()}
                />
            </Form.InputBlock>
        </Dialog.Body>

        <Dialog.Footer>

            <!-- Save -->
            <Button onclick={() => updateContact()}>Save</Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>

<!-- Delete Contact -->
<Dialog.Root bind:open={deleteContactDialog.isOpen}>
    <Dialog.Content withLoading>
        <Dialog.Header>
            <Dialog.Title
            >Delete "{deleteContactDialog.target?.fullName ||
            ''}"?
            </Dialog.Title
            >
            <Dialog.Description
            >This action cannot be undone.
            </Dialog.Description
            >
        </Dialog.Header>

        <Dialog.Footer>
            <!-- Delete -->
            <Button variant="destructive" onclick={() => deleteContact()}
            >Delete
            </Button
            >
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>

<!-- Hidden Inputs -->
<div class="hidden">
    <input
        type="file"
        id="editContactPhoto"
        name="photo"
        accept="image/*"
        class="hidden"
        onchange={(e) => showPhotoPreview(e, editContactDialog)}
    />
</div>
