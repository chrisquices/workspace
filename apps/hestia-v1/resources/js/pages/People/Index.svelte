<script lang="ts">
    void [PencilIcon, PlusIcon, UsersIcon, ContextMenu, Detail, Dialog, Form, Table, View];

    import { router } from '@inertiajs/svelte';
    import PencilIcon from '@lucide/svelte/icons/pencil';
    import PlusIcon from '@lucide/svelte/icons/plus';
    import UserIcon from '@lucide/svelte/icons/user';
    import UsersIcon from '@lucide/svelte/icons/users';
    import { SvelteMap } from 'svelte/reactivity';
    import { get } from 'svelte/store';
    import { toast } from 'svelte-sonner';

    import PersonController from '@/actions/App/Http/Controllers/PersonController';
    import Content from '@/components/Content.svelte';
    import Empty from '@/components/Empty.svelte';
    import ItemsCount from '@/components/ItemsCount.svelte';
    import NoResultsFound from '@/components/NoResultsFound.svelte';
    import ProgressDialog from '@/components/ProgressDialog.svelte';
    import Sidebar from '@/components/Sidebar.svelte';
    import { Button } from '@/components/ui/button';
    import * as ContextMenu from '@/components/ui/context-menu';
    import * as Detail from '@/components/ui/detail';
    import * as Dialog from '@/components/ui/dialog';
    import * as Form from '@/components/ui/form';
    import { Input } from '@/components/ui/input';
    import { Label } from '@/components/ui/label';
    import * as Table from '@/components/ui/table';
    import { Textarea } from '@/components/ui/textarea';
    import * as View from '@/components/ui/view';
    import AppLayout from '@/layouts/AppLayout.svelte';
    import { setupKeyboardNavigation } from '@/lib/stores/keyboardNavigation';
    import { searchStore } from '@/lib/stores/search';
    import { selected, lastSelected, resetSelection } from '@/lib/stores/selection';
    import type { Categories } from '@/lib/types/categories';
    import type { SidebarItem } from '@/lib/types/files';
    import type { Person } from '@/lib/types/people';
    import { createDialog } from '@/lib/utils/dialog.svelte';
    import { navigateTableItems } from '@/lib/utils/navigation';

    // Props
    interface Props {
        sidebarItems: SidebarItem[];
        selectedCategory: Categories;
        selectedPerson: Person | null;
        people: Person[];
    }

    let { sidebarItems, selectedCategory, selectedPerson, people }: Props = $props();

    let filteredPeople = $derived(
        !$searchStore.query.trim() || !$searchStore.isVisible
            ? people
            : people.filter((item: Person) => item.fullName?.toLowerCase().includes($searchStore.query.toLowerCase().trim()))
    );

    let selectableItemsUids = $derived(people.map((item: Person) => item.uid));

    // region --- Dialogs ----------------------------------------------------------------------------------------------
    let progressDialog = createDialog({ title: '', itemsProcessed: 0, itemsTotal: 0, currentProgressPercentage: 0 });

    let addPersonDialog = createDialog({
        categoryUid: '',
        fullName: '',
        birthDate: '',
        emails: '',
        phoneNumbers: '',
        socials: '',
        origin: '',
        notes: '',
        photoPreview: ''
    });
    let editPersonDialog = createDialog({
        fullName: '',
        birthDate: '',
        emails: '',
        phoneNumbers: '',
        socials: '',
        origin: '',
        notes: '',
        photoPreview: ''
    });
    let deletePersonDialog = createDialog();
    let deleteMultiplePeopleDialog = createDialog();

    // endregion

    // region --- Navigation -------------------------------------------------------------------------------------------
    function handleNavigate(uid: string) {
        selected.set(new Set([uid]));
        lastSelected.set(uid);
        document.querySelector(`[data-item-uid="${uid}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
    }

    function selectPerson(item: Person) {
        router.visit(`/people/${item.uid}`);
    }

    $effect(() => {
        return setupKeyboardNavigation({
            onArrowUp: () => {
                navigateTableItems(-1, filteredPeople, $lastSelected, handleNavigate);
            },
            onArrowDown: () => {
                navigateTableItems(1, filteredPeople, $lastSelected, handleNavigate);
            },
            onEscape: () => {
                resetSelection();
            },
            onModBackspaceOrDelete: () => {
                if ($selected.size > 0) deleteMultiplePeopleDialog.open();
            },
            onSelectAll: () => {
                selected.set(new Set(filteredPeople.map((item: Person) => item.uid)));
            },
            onSave: () => {
                if (addPersonDialog.isOpen) {
                    storePerson();
                } else if (editPersonDialog.isOpen) {
                    updatePerson();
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

    // region --- People Grouped By Alphabet ---------------------------------------------------------------------------
    let peopleGroupedByLetter = $derived(groupByAlphabet(filteredPeople));

    function groupByAlphabet(people: Person[]) {
        const grouped = new SvelteMap<string, Person[]>();

        people.forEach((person) => {
            const name = person.fullName || 'Unnamed';
            const firstLetter = name.charAt(0).toUpperCase();

            if (!grouped.has(firstLetter)) {
                grouped.set(firstLetter, []);
            }
            grouped.get(firstLetter)!.push(person);
        });

        return Array.from(grouped.entries())
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([letter, people]) => ({ letter, people }));
    }

    // endregion

    // region --- Store Person -----------------------------------------------------------------------------------------
    function storePerson() {
        if (!addPersonDialog.state.fullName.trim()) {
            toast.error('Full name cannot be empty');
            return;
        }

        const formData = new FormData();
        formData.append('categoryUid', selectedCategory?.uid || '');
        formData.append('fullName', addPersonDialog.state.fullName);
        formData.append('birthDate', addPersonDialog.state.birthDate);
        formData.append('origin', addPersonDialog.state.origin);
        formData.append('notes', addPersonDialog.state.notes);

        const emails = addPersonDialog.state.emails
            .split(',')
            .map((s: string) => s.trim())
            .filter(Boolean);
        const phoneNumbers = addPersonDialog.state.phoneNumbers
            .split(',')
            .map((s: string) => s.trim())
            .filter(Boolean);
        const socials = addPersonDialog.state.socials
            .split(',')
            .map((s: string) => s.trim())
            .filter(Boolean);

        emails.forEach((email: string) => formData.append('emails[]', email));
        phoneNumbers.forEach((phone: string) => formData.append('phoneNumbers[]', phone));
        socials.forEach((social: string) => formData.append('socials[]', social));

        const photoInput = document.getElementById('addPhoto') as HTMLInputElement;
        if (photoInput?.files?.[0]) formData.append('photo', photoInput.files[0]);

        router.post(PersonController.store(), formData, {
            preserveState: true,
            preserveScroll: true,
            onStart: () => {
                addPersonDialog.close();

                progressDialog.open();
                progressDialog.state.title = 'Creating person';
            },
            onSuccess: () => {
                resetSelection();
            },
            onError: () => {
                toast.error('Failed to create person');
            },
            onFinish: () => {
                setTimeout(() => {
                    progressDialog.close();
                }, 1000);
            }
        });
    }

    // endregion

    // region --- Update Person ----------------------------------------------------------------------------------------
    function showEditPersonPhotoPreview(event: Event, dialog: typeof addPersonDialog | typeof editPersonDialog) {
        const file = (event.target as HTMLInputElement).files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            const result = e.target?.result;
            if (typeof result === 'string') {
                dialog.state.photoPreview = result;
            }
        };
        reader.readAsDataURL(file);
    }

    function updatePerson() {
        const personUid = editPersonDialog.target?.uid;
        if (!personUid) return;

        const formData = new FormData();
        formData.append('uid', personUid);
        formData.append('fullName', editPersonDialog.state.fullName);
        formData.append('birthDate', editPersonDialog.state.birthDate);
        formData.append('origin', editPersonDialog.state.origin);
        formData.append('notes', editPersonDialog.state.notes);

        const emails = editPersonDialog.state.emails
            .split(',')
            .map((s: string) => s.trim())
            .filter(Boolean);
        const phoneNumbers = editPersonDialog.state.phoneNumbers
            .split(',')
            .map((s: string) => s.trim())
            .filter(Boolean);
        const socials = editPersonDialog.state.socials
            .split(',')
            .map((s: string) => s.trim())
            .filter(Boolean);

        emails.forEach((email: string) => formData.append('emails[]', email));
        phoneNumbers.forEach((phone: string) => formData.append('phoneNumbers[]', phone));
        socials.forEach((social: string) => formData.append('socials[]', social));

        const photoInput = document.getElementById('editPersonPhoto') as HTMLInputElement;
        if (photoInput?.files?.[0]) formData.append('photo', photoInput.files[0]);

        router.post(PersonController.update(), formData, {
            preserveState: true,
            preserveScroll: true,
            onStart: () => {
                editPersonDialog.close();

                progressDialog.open();
                progressDialog.state.title = 'Updating person';
            },
            onSuccess: () => {
                resetSelection();
            },
            onError: () => {
                toast.error(`Failed to update person`);
            },
            onFinish: () => {
                setTimeout(() => {
                    progressDialog.close();
                }, 1000);
            }
        });
    }

    // endregion

    // region --- Move Person ------------------------------------------------------------------------------------------
    async function movePerson(uid: string, targetUid: string | null) {
        let uids = Array.from(get(selected));

        if (uids.length === 0 && uid) {
            uids = [uid];
        }

        if (uids.length === 0) return;

        let successCount = 0;
        let failCount = 0;

        progressDialog.open();
        progressDialog.state.title = 'Moving people';

        for (const itemUid of uids) {
            await new Promise((resolve) => {
                router.post(
                    PersonController.move(),
                    {
                        personUid: itemUid,
                        targetCategoryUid: targetUid || ''
                    },
                    {
                        preserveState: true,
                        preserveScroll: true,
                        onStart: () => {
                        },
                        onSuccess: () => {
                            successCount++;
                        },
                        onError: () => {
                            failCount++;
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

            if (successCount > 0) toast.success(`${successCount} item${successCount > 1 ? 's' : ''} moved successfully`);
            if (failCount > 0) toast.error(`${failCount} item${failCount > 1 ? 's' : ''} failed to move`);
        }, 1000);
    }

    // endregion

    // region --- Delete Person ----------------------------------------------------------------------------------------
    async function deletePerson(personUid?: string): Promise<void> {
        const uid = personUid ?? deletePersonDialog.target?.uid;
        if (!uid) return;

        router.post(
            PersonController.delete(),
            {
                personUid: uid
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                    deletePersonDialog.close();

                    progressDialog.open();
                    progressDialog.state.title = 'Deleting person';
                },
                onSuccess: () => {
                    resetSelection();
                },
                onError: () => {
                    toast.error('Failed to delete person');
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

    // region --- Delete Multiple People -------------------------------------------------------------------------------
    async function deleteMultiplePeople(): Promise<void> {
        let uids = Array.from(get(selected));

        if (uids.length === 0) return;

        let successCount = 0;
        let failCount = 0;

        deleteMultiplePeopleDialog.close();

        progressDialog.open();
        progressDialog.state.title = 'Deleting people';

        for (const uid of uids) {
            await new Promise((resolve) => {
                router.post(
                    PersonController.delete(),
                    {
                        personUid: uid
                    },
                    {
                        preserveState: true,
                        preserveScroll: true,
                        onStart: () => {
                        },
                        onSuccess: () => {
                            successCount++;
                        },
                        onError: () => {
                            failCount++;
                        },
                        onFinish: () => {
                            resolve(null);
                        }
                    }
                );
            });
        }

        setTimeout(() => {
            resetSelection();

            progressDialog.close();

            if (successCount > 0) toast.success(`${successCount} item${successCount > 1 ? 's' : ''} deleted successfully`);
            if (failCount > 0) toast.error(`${failCount} item${failCount > 1 ? 's' : ''} failed to delete`);
        }, 1000);
    }

    // endregion
</script>

<AppLayout>

    <!-- Items Count -->
    <ItemsCount count={filteredPeople.length} selected={$selected.size} />

    <!-- Content -->
    <ContextMenu.Root>
        <ContextMenu.Trigger onclick={resetSelection} class="h-full w-full relative">
            <Content class="overflow-y-auto flex-grow min-h-0 pt-2 pb-6 rounded-bl-4xl">

                <!-- People -->
                {#if people.length}
                    {#if peopleGroupedByLetter.length}
                        {@const sections = peopleGroupedByLetter}

                        {#each sections as section, index (`people-${index}}`)}
                            {#if section.people.length > 0}
                                <View.Divider title={section.letter} count={section.people.length} class="px-6" />
                            {/if}

                            <View.Container mode="table">
                                {#each section.people as item (item.uid)}
                                    <View.Item
                                        mode="table"
                                        uid={item.uid}
                                        name={item.fullName}
                                        itemsSelectedCount={$selected.size}
                                        selectableItem={{ uid: item.uid, items: selectableItemsUids }}
                                        draggableItem={item}
                                        onclick={() => selectPerson(item)}
                                        isSelected={$selected.has(item.uid)}
                                        onEdit={() =>
                                            editPersonDialog.open(item, {
                                                fullName: item.fullName || '',
                                                origin: item.origin || '',
                                                birthDate: item.birthDate || '',
                                                emails: item.emails?.join(', ') || '',
                                                phoneNumbers: item.phoneNumbers?.join(', ') || '',
                                                socials: item.socials?.join(', ') || '',
                                                notes: item.notes || '',
                                                photoPreview: '',
                                            })}
                                        onDelete={() => deletePersonDialog.open(item)}
                                        onDeleteMultiple={() => deleteMultiplePeopleDialog.open()}
                                    >

                                        <!-- Password -->
                                        <Table.Cell>
                                            <div
                                                class="flex gap-4 truncate items-center flex-grow w-full min-w-0 cursor-pointer">
                                                <div class="relative h-8 w-8 flex-shrink-0">
                                                    <div
                                                        class="absolute inset-0 aspect-square rounded-xl bg-primary/10 flex items-center justify-center"
                                                    >
                                                        <UserIcon size={16} class="text-text-muted" />
                                                    </div>
                                                    {#if item.thumbUrl}
                                                        <img
                                                            src={item.thumbUrl}
                                                            alt={item.fullName}
                                                            class="absolute inset-0 w-full h-full object-cover rounded-xl"
                                                        />
                                                    {/if}
                                                </div>

                                                <p class="truncate text-ellipsis">{item.fullName}</p>
                                            </div>
                                        </Table.Cell>
                                    </View.Item>
                                {/each}
                            </View.Container>
                        {/each}
                    {:else}

                        <!-- No results found -->
                        <NoResultsFound />
                    {/if}
                {:else}

                    <!-- No People Yet -->
                    <Empty icon={UserIcon} title="No People Yet" description="A bit asocial, no?" />
                {/if}
            </Content>
        </ContextMenu.Trigger>

        <ContextMenu.Content>
            <ContextMenu.Group>

                <!-- People -->
                <ContextMenu.Item disabled>
                    <UsersIcon size={16} />
                    People
                </ContextMenu.Item>

                <!-- Separator -->
                <ContextMenu.Separator />

                <!-- Add Person -->
                <ContextMenu.Item onclick={() => addPersonDialog.open()}>
                    <PlusIcon size={16} />
                    Add Person
                </ContextMenu.Item>
            </ContextMenu.Group>
        </ContextMenu.Content>
    </ContextMenu.Root>

    <!-- Sidebar (Right) -->
    <ContextMenu.Root>
        <ContextMenu.Trigger>
            <Sidebar module="people" direction="right" skeleton={true}>
                <Detail.Container>

                    <!-- Photo -->
                    <Detail.Preview
                        size="full"
                        aspectRatio="aspect-square"
                        src={selectedPerson?.thumbUrl}
                        alt={selectedPerson?.fullName}
                        backgroundIcon={UserIcon}
                    />

                    <!-- Full Name -->
                    <Detail.Block>
                        <Detail.Label>Full Name</Detail.Label>
                        <Detail.Value>{selectedPerson?.fullName || '-'}</Detail.Value>
                    </Detail.Block>

                    <!-- Origin -->
                    <Detail.Block>
                        <Detail.Label>Origin</Detail.Label>
                        <Detail.Value>{selectedPerson?.origin || '-'}</Detail.Value>
                    </Detail.Block>

                    <!-- Birth Date -->
                    <Detail.Block>
                        <Detail.Label>Birth Date</Detail.Label>
                        <Detail.Value>{selectedPerson?.birthDateFormatted || '-'}</Detail.Value>
                    </Detail.Block>

                    <!-- Emails -->
                    <Detail.Block>
                        <Detail.Label>Emails</Detail.Label>
                        <Detail.Value>{selectedPerson?.emails ? selectedPerson?.emails?.join(', ') : '-'}</Detail.Value>
                    </Detail.Block>

                    <!-- Phone Numbers -->
                    <Detail.Block>
                        <Detail.Label>Phone Numbers</Detail.Label>
                        <Detail.Value>{selectedPerson?.phoneNumbers ? selectedPerson?.phoneNumbers?.join(', ') : '-'}</Detail.Value>
                    </Detail.Block>

                    <!-- Socials -->
                    <Detail.Block>
                        <Detail.Label>Socials</Detail.Label>
                        <Detail.Value>{selectedPerson?.socials ? selectedPerson?.socials?.join(', ') : '-'}</Detail.Value>
                    </Detail.Block>

                    <!-- Notes -->
                    <Detail.Block>
                        <Detail.Label>Notes</Detail.Label>
                        <Detail.Value>{selectedPerson?.notes || '-'}</Detail.Value>
                    </Detail.Block>
                </Detail.Container>
            </Sidebar>
        </ContextMenu.Trigger>

        <ContextMenu.Content>
            <ContextMenu.Group>

                <!-- Person Info -->
                <ContextMenu.Item disabled>
                    <UserIcon size={16} />
                    {selectedPerson?.fullName || 'Person Info'}
                </ContextMenu.Item>

                <!-- Separator -->
                <ContextMenu.Separator />

                <!-- Edit -->
                {#if selectedPerson}
                    <ContextMenu.Item
                        onclick={() =>
                            editPersonDialog.open(selectedPerson, {
                                fullName: selectedPerson.fullName || '',
                                birthDate: selectedPerson.birthDate || '',
                                emails: selectedPerson.emails?.join(', ') || '',
                                phoneNumbers: selectedPerson.phoneNumbers?.join(', ') || '',
                                socials: selectedPerson.socials?.join(', ') || '',
                                origin: selectedPerson.origin || '',
                                notes: selectedPerson.notes || '',
                                photoPreview: '',
                            })}
                    >
                        <PencilIcon size={16} />
                        Edit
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

    <!-- Add Person -->
    <Dialog.Root bind:open={addPersonDialog.isOpen}>
        <Dialog.Content>
            <Dialog.Header>
                <Dialog.Title>Add Person</Dialog.Title>
            </Dialog.Header>

            <Form.Container>
                <!-- Photo Upload -->
                <div class="col-span-full flex justify-center">
                    <div class="flex flex-col items-center gap-4">
                        <div class="relative w-32 h-32 flex-shrink-0">
                            <div
                                class="absolute inset-0 aspect-square rounded-xl bg-primary/10 flex items-center justify-center">
                                <UserIcon size={40} class="text-text-muted" />
                            </div>
                            {#if addPersonDialog.state.photoPreview}
                                <img
                                    src={addPersonDialog.state.photoPreview}
                                    alt="preview"
                                    class="absolute inset-0 aspect-square w-32 h-32 rounded-xl object-cover"
                                />
                            {/if}
                        </div>
                        <input
                            type="file"
                            id="addPhoto"
                            name="photo"
                            accept="image/*"
                            class="hidden"
                            onchange={(e) => showEditPersonPhotoPreview(e, addPersonDialog)}
                        />
                        <Button type="button" variant="outline" size="sm"
                                onclick={() => document.getElementById('addPhoto')?.click()}>
                            Select Photo
                        </Button>
                    </div>
                </div>

                <!-- Full Name -->
                <Form.InputBlock>
                    <Label for="new-person-full-name">Full Name</Label>
                    <Input
                        bind:value={addPersonDialog.state.fullName}
                        id="new-person-full-name"
                        name="fullName"
                        placeholder="Full Name"
                        onkeydown={(e) => {
                            if (e.key === 'Enter') storePerson();
                        }}
                    />
                </Form.InputBlock>

                <!-- Origin -->
                <Form.InputBlock>
                    <Label for="new-person-origin">Origin</Label>
                    <Input
                        bind:value={addPersonDialog.state.origin}
                        id="new-person-origin"
                        name="origin"
                        placeholder="Enter origin"
                        onkeydown={(e) => {
                            if (e.key === 'Enter') storePerson();
                        }}
                    />
                </Form.InputBlock>

                <!-- Birth Date -->
                <Form.InputBlock>
                    <Label for="new-person-birth-date">Birth date</Label>
                    <Input
                        bind:value={addPersonDialog.state.birthDate}
                        id="new-person-birth-date"
                        name="birthDate"
                        type="date"
                        onkeydown={(e) => {
                            if (e.key === 'Enter') storePerson();
                        }}
                    />
                </Form.InputBlock>

                <!-- Phone Numbers -->
                <Form.InputBlock>
                    <Label for="new-person-phone-numbers">Phone Numbers</Label>
                    <Input
                        bind:value={addPersonDialog.state.phoneNumbers}
                        id="new-person-phone-numbers"
                        name="phoneNumbers"
                        placeholder="+1 234 567 8900, +1 555 0100"
                        onkeydown={(e) => {
                            if (e.key === 'Enter') storePerson();
                        }}
                    />
                </Form.InputBlock>

                <!-- Emails -->
                <Form.InputBlock>
                    <Label for="new-person-emails">Emails</Label>
                    <Input
                        bind:value={addPersonDialog.state.emails}
                        id="new-person-emails"
                        name="emails"
                        placeholder="email@example.com, other@example.com"
                        onkeydown={(e) => {
                            if (e.key === 'Enter') storePerson();
                        }}
                    />
                </Form.InputBlock>

                <!-- Socials -->
                <Form.InputBlock>
                    <Label for="new-person-socials">Socials</Label>
                    <Textarea
                        bind:value={addPersonDialog.state.socials}
                        id="new-person-socials"
                        name="socials"
                        placeholder="https://..., https://..."
                        rows={4}
                        onkeydown={(e) => {
                            if (e.key === 'Enter') storePerson();
                        }}
                    />
                </Form.InputBlock>

                <!-- Notes -->
                <Form.InputBlock>
                    <Label for="new-person-notes">Notes</Label>
                    <Textarea
                        bind:value={addPersonDialog.state.notes}
                        id="new-person-notes"
                        name="notes"
                        placeholder="Freeform notes"
                        rows={4}
                        onkeydown={(e) => {
                            if (e.key === 'Enter') storePerson();
                        }}
                    />
                </Form.InputBlock>
            </Form.Container>

            <Dialog.Footer>

                <!-- Cancel -->
                <Button variant="ghost" onclick={() => addPersonDialog.close()}>Cancel</Button>

                <!-- Create -->
                <Button onclick={() => storePerson()}>Create</Button>
            </Dialog.Footer>
        </Dialog.Content>
    </Dialog.Root>

    <!-- Edit Person -->
    <Dialog.Root bind:open={editPersonDialog.isOpen}>
        <Dialog.Content>
            <Dialog.Header>
                <Dialog.Title>Edit {editPersonDialog.target?.fullName || ''}</Dialog.Title>
            </Dialog.Header>

            <Form.Container>
                <!-- Photo Upload -->
                <div class="flex justify-center">
                    <div class="flex flex-col items-center gap-4">
                        <div class="relative w-32 h-32 flex-shrink-0">
                            <div
                                class="absolute inset-0 aspect-square rounded-xl bg-primary/10 flex items-center justify-center">
                                <UserIcon size={40} class="text-text-muted" />
                            </div>
                            {#if editPersonDialog.state.photoPreview}
                                <img
                                    src={editPersonDialog.state.photoPreview}
                                    alt="preview"
                                    class="absolute inset-0 aspect-square w-32 h-32 rounded-xl object-cover"
                                />
                            {:else if editPersonDialog.target?.thumbUrl}
                                <img
                                    src={editPersonDialog.target.thumbUrl}
                                    alt="current"
                                    class="absolute inset-0 aspect-square w-32 h-32 rounded-xl object-cover"
                                />
                            {/if}
                        </div>
                        <input
                            type="file"
                            id="editPersonPhoto"
                            name="photo"
                            accept="image/*"
                            class="hidden"
                            onchange={(e) => showEditPersonPhotoPreview(e, editPersonDialog)}
                        />
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onclick={() => document.getElementById('editPersonPhoto')?.click()}
                        >
                            Change Photo
                        </Button>
                    </div>
                </div>

                <!-- Full Name -->
                <Form.InputBlock>
                    <Label for="edit-person-full-name">Full Name</Label>
                    <Input
                        bind:value={editPersonDialog.state.fullName}
                        id="edit-person-full-name"
                        name="fullName"
                        placeholder="Full name"
                        onkeydown={(e) => {
                            if (e.key === 'Enter') updatePerson();
                        }}
                    />
                </Form.InputBlock>

                <!-- Origin -->
                <Form.InputBlock>
                    <Label for="edit-person-origin">Origin</Label>
                    <Input
                        bind:value={editPersonDialog.state.origin}
                        id="edit-person-origin"
                        name="origin"
                        placeholder="Enter origin"
                        onkeydown={(e) => {
                            if (e.key === 'Enter') updatePerson();
                        }}
                    />
                </Form.InputBlock>

                <!-- Birth Date -->
                <Form.InputBlock>
                    <Label for="edit-person-birth-date">Birth date</Label>
                    <Input
                        bind:value={editPersonDialog.state.birthDate}
                        id="edit-person-birth-date"
                        name="birthDate"
                        type="date"
                        onkeydown={(e) => {
                            if (e.key === 'Enter') updatePerson();
                        }}
                    />
                </Form.InputBlock>

                <!-- Phone Numbers -->
                <Form.InputBlock>
                    <Label for="edit-person-phone-numbers">Phone Numbers</Label>
                    <Input
                        bind:value={editPersonDialog.state.phoneNumbers}
                        id="edit-person-phone-numbers"
                        name="phoneNumbers"
                        placeholder="+1 234 567 8900, +1 555 0100"
                        onkeydown={(e) => {
                            if (e.key === 'Enter') updatePerson();
                        }}
                    />
                </Form.InputBlock>

                <!-- Emails -->
                <Form.InputBlock>
                    <Label for="edit-person-emails">Emails</Label>
                    <Input
                        bind:value={editPersonDialog.state.emails}
                        id="edit-person-emails"
                        name="emails"
                        placeholder="email@example.com, other@example.com"
                        onkeydown={(e) => {
                            if (e.key === 'Enter') updatePerson();
                        }}
                    />
                </Form.InputBlock>

                <!-- Socials -->
                <Form.InputBlock>
                    <Label for="edit-person-socials">Socials</Label>
                    <Textarea
                        bind:value={editPersonDialog.state.socials}
                        id="edit-person-socials"
                        name="socials"
                        placeholder="https://..., https://..."
                        rows={4}
                        onkeydown={(e) => {
                            if (e.key === 'Enter') updatePerson();
                        }}
                    />
                </Form.InputBlock>

                <!-- Notes -->
                <Form.InputBlock>
                    <Label for="edit-person-notes">Notes</Label>
                    <Textarea
                        bind:value={editPersonDialog.state.notes}
                        id="edit-person-notes"
                        name="notes"
                        placeholder="Freeform notes"
                        rows={4}
                        onkeydown={(e) => {
                            if (e.key === 'Enter') updatePerson();
                        }}
                    />
                </Form.InputBlock>
            </Form.Container>

            <Dialog.Footer>

                <!-- Cancel -->
                <Button variant="ghost" onclick={() => editPersonDialog.close()}>Cancel</Button>

                <!-- Save -->
                <Button onclick={() => updatePerson()}>Save</Button>
            </Dialog.Footer>
        </Dialog.Content>
    </Dialog.Root>

    <!-- Delete Person -->
    <Dialog.Root bind:open={deletePersonDialog.isOpen}>
        <Dialog.Content>
            <Dialog.Header>
                <Dialog.Title>Delete {deletePersonDialog.target?.fullName || ''}?</Dialog.Title>
                <Dialog.Description>This action cannot be undone.</Dialog.Description>
            </Dialog.Header>

            <Dialog.Footer>

                <!-- Cancel -->
                <Button variant="ghost" onclick={() => deletePersonDialog.close()}>Cancel</Button>

                <!-- Delete -->
                <Button variant="destructive" onclick={() => deletePerson()}>Delete</Button>
            </Dialog.Footer>
        </Dialog.Content>
    </Dialog.Root>

    <!-- Delete Multiple People -->
    <Dialog.Root bind:open={deleteMultiplePeopleDialog.isOpen}>
        <Dialog.Content>
            <Dialog.Header>
                <Dialog.Title>Delete {$selected.size} People?</Dialog.Title>
                <Dialog.Description>This action cannot be undone.</Dialog.Description>
            </Dialog.Header>

            <Dialog.Footer>

                <!-- Cancel -->
                <Button variant="ghost" onclick={() => deleteMultiplePeopleDialog.close()}>Cancel</Button>

                <!-- Delete -->
                <Button variant="destructive" onclick={() => deleteMultiplePeople()}>Delete</Button>
            </Dialog.Footer>
        </Dialog.Content>
    </Dialog.Root>
</AppLayout>
