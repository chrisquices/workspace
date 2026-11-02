<script setup lang="ts">
import { ListFilter, Pencil, Plus, Trash2, UserRound, UsersRound } from '@lucide/vue';
import { computed, ref } from 'vue';
import { useInertiaHelperForm } from 'workspace-packages/inertia-helper';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from 'workspace-packages/ui/alert-dialog';
import { Button } from 'workspace-packages/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from 'workspace-packages/ui/card';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuLabel, ContextMenuSeparator, ContextMenuTrigger } from 'workspace-packages/ui/context-menu';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from 'workspace-packages/ui/empty';
import { Input } from 'workspace-packages/ui/input';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from 'workspace-packages/ui/dialog';
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel, FieldTitle } from 'workspace-packages/ui/field';
import { RadioGroup, RadioGroupItem } from 'workspace-packages/ui/radio-group';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from 'workspace-packages/ui/table';
import { deleteMethod, store, update } from '@/routes/staff';

const props = defineProps<{
    staff: { uid: string; name: string; lastName: string; status: string }[];
}>();

// region --- Staff State ------------------------------------------------------------------------------------------------------------------
const search = ref('');
const visibleStaff = computed(function () {
    return props.staff.filter(function (person) {
        return `${person.name} ${person.lastName}`.toLowerCase().includes(search.value.toLowerCase().trim());
    });
});

const addStaffDialog = useInertiaHelperForm({
    config: { openable: true, minimumLoading: true },
    form: {
        name: '',
        lastName: '',
        status: 'active',

        handleSubmit(): void {
            if (this.processing) return;
            this.transform(function (data) {
                return {
                    name: data.name.trim(),
                    lastName: data.lastName.trim(),
                    status: data.status,
                };
            });
            this.submit();
        },

        submit(): void {
            this.post(store.url(), {
                onSuccess() {
                    addStaffDialog.hide();
                },
            });
        },
    },
});

const editStaffDialog = useInertiaHelperForm({
    config: { openable: true, minimumLoading: true },
    form: {
        uid: '',
        name: '',
        lastName: '',
        status: 'active',

        handleSubmit(): void {
            if (this.processing) return;
            this.transform(function (data) {
                return { name: data.name.trim(), lastName: data.lastName.trim(), status: data.status };
            });
            this.submit();
        },

        submit(): void {
            this.put(update.url(this.uid), {
                onSuccess() {
                    editStaffDialog.hide();
                },
            });
        },
    },
});

const deleteStaffAlertDialog = useInertiaHelperForm({
    config: { openable: true, minimumLoading: true },
    form: {
        uid: '',
        name: '',

        handleSubmit(): void {
            if (this.processing) return;
            this.submit();
        },

        submit(): void {
            this.delete(deleteMethod.url(this.uid), {
                onSuccess() {
                    deleteStaffAlertDialog.hide();
                },
            });
        },
    },
});

// endregion
</script>

<template>
    <div class="min-w-0 flex-1 px-6 py-8 sm:px-8 lg:px-12">
        <div class="mx-auto flex w-full max-w-6xl flex-col gap-8">
            <header class="flex flex-wrap items-end justify-between gap-5">
                <div class="space-y-2">
                    <h1 class="text-3xl font-semibold tracking-tight text-foreground">Staff</h1>
                </div>

                <!-- Add staff member -->
                <Button type="button" variant="primary" size="default" @click="addStaffDialog.show()">
                    <Plus />
                    Add staff member
                </Button>
            </header>

            <!-- Staff directory -->
            <Card>
                <CardHeader>
                    <CardTitle class="sr-only">Staff directory</CardTitle>
                    <CardDescription class="sr-only">View and manage your staff in one place.</CardDescription>

                    <CardAction class="flex flex-wrap gap-2">

                        <!-- Search staff -->
                        <Input
                            id="staff-search"
                            type="search"
                            v-model="search"
                            placeholder="Search staff"
                            class="w-full sm:w-56" />

                        <!-- Filter staff -->
                        <Button type="button" variant="outline" size="default" disabled>
                            <ListFilter />
                            Filter
                        </Button>
                    </CardAction>
                </CardHeader>

                <CardContent class="px-0">

                    <!-- Staff list -->
                    <Table>
                        <TableHeader>
                            <TableRow class="border-0!">

                                <!-- Name -->
                                <TableHead>
                                    Name
                                </TableHead>

                                <!-- Last name -->
                                <TableHead>
                                    Last name
                                </TableHead>

                                <!-- Status -->
                                <TableHead>
                                    Status
                                </TableHead>
                            </TableRow>
                        </TableHeader>

                        <TableBody>

                            <!-- Staff actions -->
                            <ContextMenu v-for="person in visibleStaff" :key="person.uid">
                                <ContextMenuTrigger as-child>
                                    <TableRow>

                                        <!-- Name -->
                                        <TableCell>
                                            {{ person.name }}
                                        </TableCell>

                                        <!-- Last name -->
                                        <TableCell>
                                            {{ person.lastName }}
                                        </TableCell>

                                        <!-- Status -->
                                        <TableCell class="capitalize">
                                            {{ person.status }}
                                        </TableCell>
                                    </TableRow>
                                </ContextMenuTrigger>

                                <ContextMenuContent>

                                    <!-- Label -->
                                    <ContextMenuLabel>
                                        <UserRound /> {{ person.name }} {{ person.lastName }}
                                    </ContextMenuLabel>

                                    <!-- Separator -->
                                    <ContextMenuSeparator />

                                    <!-- Edit -->
                                    <ContextMenuItem @select="editStaffDialog.show({uid: person.uid, name: person.name, lastName: person.lastName, status: person.status})">
                                        <Pencil /> Edit
                                    </ContextMenuItem>

                                    <!-- Delete -->
                                    <ContextMenuItem variant="destructive" @select="deleteStaffAlertDialog.show({ uid: person.uid, name: `${person.name} ${person.lastName}` })">
                                        <Trash2 /> Delete
                                    </ContextMenuItem>
                                </ContextMenuContent>
                            </ContextMenu>

                            <!-- No staff members -->
                            <TableEmpty v-if="visibleStaff.length === 0" :colspan="3">

                                <!-- No staff members -->
                                <Empty>
                                    <EmptyHeader>
                                        <EmptyMedia variant="icon">
                                            <UsersRound />
                                        </EmptyMedia>
                                        <EmptyTitle>{{ search ? 'No matching staff' : 'No staff members yet' }}</EmptyTitle>
                                        <EmptyDescription>{{ search ? 'Try a different search.' : 'Your staff directory will appear here once you add people to your institution.' }}</EmptyDescription>
                                    </EmptyHeader>
                                </Empty>
                            </TableEmpty>
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    </div>

    <!-- Add Staff Member -->
    <Dialog
        :open="addStaffDialog.isOpen"
        :dismissible="!addStaffDialog.processing"
        :processing="addStaffDialog.processing"
        @update:open="addStaffDialog.setOpen">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Add Staff Member</DialogTitle>
                <DialogDescription>Enter the staff member’s details.</DialogDescription>
            </DialogHeader>

            <div>
                <form id="add-staff-form" @submit.prevent="addStaffDialog.handleSubmit()">
                    <FieldGroup>

                        <!-- Name -->
                        <Field orientation="vertical" :data-invalid="Boolean(addStaffDialog.errors.name)">
                            <FieldLabel for="add-staff-name">Name</FieldLabel>
                            <FieldContent>

                                <!-- Name -->
                                <Input
                                    id="add-staff-name"
                                    type="text"
                                    v-model="addStaffDialog.name"
                                    required />
                                <FieldError v-if="addStaffDialog.errors.name" :errors="[addStaffDialog.errors.name]" />
                            </FieldContent>
                        </Field>

                        <!-- Last name -->
                        <Field orientation="vertical" :data-invalid="Boolean(addStaffDialog.errors.lastName)">
                            <FieldLabel for="add-staff-last-name">Last name</FieldLabel>
                            <FieldContent>

                                <!-- Last name -->
                                <Input
                                    id="add-staff-last-name"
                                    type="text"
                                    v-model="addStaffDialog.lastName"
                                    required />
                                <FieldError v-if="addStaffDialog.errors.lastName" :errors="[addStaffDialog.errors.lastName]" />
                            </FieldContent>
                        </Field>

                        <!-- Status -->
                        <Field orientation="vertical" :data-invalid="Boolean(addStaffDialog.errors.status)">
                            <FieldTitle>Status</FieldTitle>
                            <FieldContent>

                                <!-- Status -->
                                <div>

                                    <!-- Status -->
                                    <RadioGroup v-model="addStaffDialog.status" class="flex gap-6">

                                        <!-- Active -->
                                        <Field orientation="horizontal" :data-invalid="false">
                                            <RadioGroupItem id="add-staff-active" value="active" />
                                            <FieldContent><FieldLabel for="add-staff-active">Active</FieldLabel></FieldContent>
                                        </Field>

                                        <!-- Inactive -->
                                        <Field orientation="horizontal" :data-invalid="false">
                                            <RadioGroupItem id="add-staff-inactive" value="inactive" />
                                            <FieldContent><FieldLabel for="add-staff-inactive">Inactive</FieldLabel></FieldContent>
                                        </Field>
                                    </RadioGroup>
                                </div>
                                <FieldError v-if="addStaffDialog.errors.status" :errors="[addStaffDialog.errors.status]" />
                            </FieldContent>
                        </Field>
                    </FieldGroup>
                </form>
            </div>

            <DialogFooter>

                <!-- Cancel -->
                <DialogClose as-child>

                    <!-- Cancel -->
                    <Button type="button" variant="outline" size="default">
                        Cancel
                    </Button>
                </DialogClose>

                <!-- Save -->
                <Button type="submit" form="add-staff-form" variant="primary" size="default" :disabled="addStaffDialog.processing">
                    Save
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>

    <!-- Edit Staff Member -->
    <Dialog
        :open="editStaffDialog.isOpen"
        :dismissible="!editStaffDialog.processing"
        :processing="editStaffDialog.processing"
        @update:open="editStaffDialog.setOpen">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Edit Staff Member</DialogTitle>
                <DialogDescription>Enter the staff member’s details.</DialogDescription>
            </DialogHeader>

            <div>
                <form id="edit-staff-form" @submit.prevent="editStaffDialog.handleSubmit()">
                    <FieldGroup>

                        <!-- Name -->
                        <Field orientation="vertical" :data-invalid="Boolean(editStaffDialog.errors.name)">
                            <FieldLabel for="edit-staff-name">Name</FieldLabel>
                            <FieldContent>

                                <!-- Name -->
                                <Input
                                    id="edit-staff-name"
                                    type="text"
                                    v-model="editStaffDialog.name"
                                    required />
                                <FieldError v-if="editStaffDialog.errors.name" :errors="[editStaffDialog.errors.name]" />
                            </FieldContent>
                        </Field>

                        <!-- Last name -->
                        <Field orientation="vertical" :data-invalid="Boolean(editStaffDialog.errors.lastName)">
                            <FieldLabel for="edit-staff-last-name">Last name</FieldLabel>
                            <FieldContent>

                                <!-- Last name -->
                                <Input
                                    id="edit-staff-last-name"
                                    type="text"
                                    v-model="editStaffDialog.lastName"
                                    required />
                                <FieldError v-if="editStaffDialog.errors.lastName" :errors="[editStaffDialog.errors.lastName]" />
                            </FieldContent>
                        </Field>

                        <!-- Status -->
                        <Field orientation="vertical" :data-invalid="Boolean(editStaffDialog.errors.status)">
                            <FieldTitle>Status</FieldTitle>
                            <FieldContent>

                                <!-- Status -->
                                <div>

                                    <!-- Status -->
                                    <RadioGroup v-model="editStaffDialog.status" class="flex gap-6">

                                        <!-- Active -->
                                        <Field orientation="horizontal" :data-invalid="false">
                                            <RadioGroupItem id="edit-staff-active" value="active" />
                                            <FieldContent><FieldLabel for="edit-staff-active">Active</FieldLabel></FieldContent>
                                        </Field>

                                        <!-- Inactive -->
                                        <Field orientation="horizontal" :data-invalid="false">
                                            <RadioGroupItem id="edit-staff-inactive" value="inactive" />
                                            <FieldContent><FieldLabel for="edit-staff-inactive">Inactive</FieldLabel></FieldContent>
                                        </Field>
                                    </RadioGroup>
                                </div>
                                <FieldError v-if="editStaffDialog.errors.status" :errors="[editStaffDialog.errors.status]" />
                            </FieldContent>
                        </Field>
                    </FieldGroup>
                </form>
            </div>

            <DialogFooter>

                <!-- Cancel -->
                <DialogClose as-child>

                    <!-- Cancel -->
                    <Button type="button" variant="outline" size="default">
                        Cancel
                    </Button>
                </DialogClose>

                <!-- Save -->
                <Button type="submit" form="edit-staff-form" variant="primary" size="default" :disabled="editStaffDialog.processing">
                    Save
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>

    <!-- Delete staff member? -->
    <AlertDialog
        :open="deleteStaffAlertDialog.isOpen"
        :dismissible="!deleteStaffAlertDialog.processing"
        :processing="deleteStaffAlertDialog.processing"
        @update:open="deleteStaffAlertDialog.setOpen">
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Delete staff member?</AlertDialogTitle>
                <AlertDialogDescription>Delete {{ deleteStaffAlertDialog.name }} from the staff directory? This cannot be undone.</AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

                <!-- Cancel -->
                <AlertDialogCancel>Cancel</AlertDialogCancel>

                <!-- Delete -->
                <AlertDialogAction variant="destructive" :disabled="deleteStaffAlertDialog.processing" @click.prevent="deleteStaffAlertDialog.handleSubmit()"> Delete </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
</template>
