<script setup lang="ts">
import { ListFilter, Pencil, Plus, Trash2, UsersRound } from '@lucide/vue';
import { computed, ref } from 'vue';
import { useInertiaHelperForm } from 'workspace-packages/inertia-helper';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from 'workspace-packages/ui/alert-dialog';
import { Button } from 'workspace-packages/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from 'workspace-packages/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from 'workspace-packages/ui/empty';
import { Input } from 'workspace-packages/ui/input';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from 'workspace-packages/ui/dialog';
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from 'workspace-packages/ui/field';
import { NativeSelect, NativeSelectOption } from 'workspace-packages/ui/native-select';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from 'workspace-packages/ui/table';
import { deleteMethod, store, update } from '@/routes/staff';

const props = defineProps<{
    staff: { uid: string; name: string; last_name: string; status: string }[];
}>();

// region --- Staff State ------------------------------------------------------------------------------------------------------------------
const search = ref('');
const visibleStaff = computed(function () {
    return props.staff.filter(function (person) {
        return `${person.name} ${person.last_name}`
            .toLowerCase()
            .includes(search.value.toLowerCase().trim());
    });
});

const saveStaffDialog = useInertiaHelperForm({
    config: { openable: true, minimumLoading: true },
    form: {
        uid: '',
        name: '',
        last_name: '',
        status: 'active',

        handleSubmit(): void {
            if (this.processing) return;
            this.transform(function (data) {
                return {
                    name: data.name.trim(),
                    last_name: data.last_name.trim(),
                    status: data.status,
                };
            });
            this.submit();
        },

        submit(): void {
            const options = {
                onSuccess() {
                    saveStaffDialog.hide();
                },
            };

            if (this.uid) this.put(update.url(this.uid), options);
            else this.post(store.url(), options);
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
                    <h1
                        class="text-3xl font-semibold tracking-tight text-foreground">
                        Staff
                    </h1>
                </div>

                <!-- Add staff member -->
                <Button type="button" variant="primary" size="default" @click="saveStaffDialog.show()">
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

                                <!-- Status -->
                                <TableHead>
                                    Status
                                </TableHead>

                                <!-- Actions -->
                                <TableHead>
                                    Actions
                                </TableHead>
                            </TableRow>
                        </TableHeader>

                        <TableBody>

                            <!-- Empty staff list -->
                            <TableRow
                                v-for="person in visibleStaff"
                                :key="person.uid">

                                <!-- Name -->
                                <TableCell>
                                    {{ person.name }} {{ person.last_name }}
                                </TableCell>

                                <!-- Status -->
                                <TableCell class="capitalize">
                                    {{ person.status }}
                                </TableCell>

                                <!-- Actions -->
                                <TableCell>

                                    <!-- Edit staff -->
                                    <Button type="button" variant="ghost" size="icon" @click="saveStaffDialog.show(person)">
                                        <Pencil />
                                        <span class="sr-only">Edit {{ person.name }} {{ person.last_name }}</span>
                                    </Button>

                                    <!-- Delete staff -->
                                    <Button type="button" variant="ghost" size="icon" @click="deleteStaffAlertDialog.show({ uid: person.uid, name: `${person.name} ${person.last_name}` })">
                                        <Trash2 />
                                        <span class="sr-only">Delete {{ person.name }} {{ person.last_name }}</span>
                                    </Button>
                                </TableCell>
                            </TableRow>

                            <!-- No staff members -->
                            <TableEmpty
                                v-if="visibleStaff.length === 0"
                                :colspan="3">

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

    <!-- Enter the staff member’s details. -->
    <Dialog
        :open="saveStaffDialog.isOpen"
        :dismissible="!saveStaffDialog.processing"
        :processing="saveStaffDialog.processing"
        @update:open="saveStaffDialog.setOpen">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>{{ saveStaffDialog.uid ? 'Edit staff member' : 'Add staff member' }}</DialogTitle>
                <DialogDescription>Enter the staff member’s details.</DialogDescription>
            </DialogHeader>

            <div>
                <form
                    id="staff-form"
                    @submit.prevent="saveStaffDialog.handleSubmit()">
                    <FieldGroup>

                        <!-- Name -->
                        <Field
                            orientation="vertical"
                            :data-invalid="Boolean(saveStaffDialog.errors.name)">
                            <FieldLabel for="staff-name">Name</FieldLabel>
                            <FieldContent>

                                <!-- Name -->
                                <Input
                                    id="staff-name"
                                    type="text"
                                    v-model="saveStaffDialog.name"
                                    required />
                                <FieldError
                                    v-if="saveStaffDialog.errors.name"
                                    :errors="[saveStaffDialog.errors.name]" />
                            </FieldContent>
                        </Field>

                        <!-- Last name -->
                        <Field
                            orientation="vertical"
                            :data-invalid="Boolean(saveStaffDialog.errors.last_name)">
                            <FieldLabel for="staff-last-name">Last name</FieldLabel>
                            <FieldContent>

                                <!-- Last name -->
                                <Input
                                    id="staff-last-name"
                                    type="text"
                                    v-model="saveStaffDialog.last_name"
                                    required />
                                <FieldError
                                    v-if="saveStaffDialog.errors.last_name"
                                    :errors="[saveStaffDialog.errors.last_name]" />
                            </FieldContent>
                        </Field>

                        <!-- Status -->
                        <Field
                            orientation="vertical"
                            :data-invalid="Boolean(saveStaffDialog.errors.status)">
                            <FieldLabel for="staff-status">Status</FieldLabel>
                            <FieldContent>

                                <!-- Status -->
                                <div>

                                    <!-- Status -->
                                    <NativeSelect
                                        id="staff-status"
                                        v-model="saveStaffDialog.status">
                                        <NativeSelectOption value="active">Active</NativeSelectOption>
                                        <NativeSelectOption value="inactive">Inactive</NativeSelectOption>
                                    </NativeSelect>
                                </div>
                                <FieldError
                                    v-if="saveStaffDialog.errors.status"
                                    :errors="[saveStaffDialog.errors.status]" />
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
                <Button type="submit" form="staff-form" variant="primary" size="default" :disabled="saveStaffDialog.processing">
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
                <AlertDialogAction
                    variant="destructive"
                    :disabled="deleteStaffAlertDialog.processing"
                    @click.prevent="deleteStaffAlertDialog.handleSubmit()">
                    Delete
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
</template>
