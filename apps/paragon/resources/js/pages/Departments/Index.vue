<script setup lang="ts">
import { Building2, Pencil, Plus, Trash2 } from '@lucide/vue';
import { computed, ref } from 'vue';
import { useInertiaHelperForm } from 'workspace-packages/inertia-helper';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from 'workspace-packages/ui/alert-dialog';
import { Button } from 'workspace-packages/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from 'workspace-packages/ui/card';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuLabel, ContextMenuSeparator, ContextMenuTrigger } from 'workspace-packages/ui/context-menu';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from 'workspace-packages/ui/dialog';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from 'workspace-packages/ui/empty';
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from 'workspace-packages/ui/field';
import { Input } from 'workspace-packages/ui/input';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from 'workspace-packages/ui/table';
import { deleteMethod, store, update } from '@/routes/departments';

const props = defineProps<{ departments: { uid: string; name: string }[] }>();

// region --- Department State -------------------------------------------------------------------------------------------------------------
const search = ref('');
const visibleDepartments = computed(function () {
    return props.departments.filter(function (department) {
        return department.name.toLowerCase().includes(search.value.toLowerCase().trim());
    });
});

const addDepartmentDialog = useInertiaHelperForm({
    config: { openable: true, minimumLoading: true },
    form: {
        name: '',

        handleSubmit(): void {
            if (this.processing) return;
            this.name = this.name.trim();
            this.submit();
        },

        submit(): void {
            this.post(store.url(), {
                onSuccess() {
                    addDepartmentDialog.hide();
                },
            });
        },
    },
});

const editDepartmentDialog = useInertiaHelperForm({
    config: { openable: true, minimumLoading: true },
    form: {
        uid: '',
        name: '',

        handleSubmit(): void {
            if (this.processing) return;
            this.name = this.name.trim();
            this.submit();
        },

        submit(): void {
            this.put(update.url(this.uid), {
                onSuccess() {
                    editDepartmentDialog.hide();
                },
            });
        },
    },
});

const deleteDepartmentAlertDialog = useInertiaHelperForm({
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
                    deleteDepartmentAlertDialog.hide();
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
                <h1 class="text-3xl font-semibold tracking-tight text-foreground">Departments</h1>

                <!-- Add department -->
                <Button type="button" variant="primary" size="default" @click="addDepartmentDialog.show()">
                    <Plus />
                    Add department
                </Button>
            </header>

            <!-- Department directory -->
            <Card>
                <CardHeader>
                    <CardTitle class="sr-only">Department directory</CardTitle>
                    <CardDescription class="sr-only">View and manage departments.</CardDescription>
                    <CardAction>

                        <!-- Search departments -->
                        <Input
                            id="department-search"
                            type="search"
                            v-model="search"
                            placeholder="Search departments"
                            class="w-full sm:w-56" />
                    </CardAction>
                </CardHeader>

                <CardContent class="px-0">

                    <!-- Departments -->
                    <Table>
                        <TableHeader>
                            <TableRow>

                                <!-- Name -->
                                <TableHead>
                                    Name
                                </TableHead>

                            </TableRow>
                        </TableHeader>

                        <TableBody>

                            <!-- Departments -->
                            <ContextMenu v-for="department in visibleDepartments" :key="department.uid">
                                <ContextMenuTrigger as-child>
                                    <TableRow>

                                        <!-- Name -->
                                        <TableCell>
                                            {{ department.name }}
                                        </TableCell>
                                    </TableRow>
                                </ContextMenuTrigger>

                                <ContextMenuContent>

                                    <!-- Label -->
                                    <ContextMenuLabel>
                                        <Building2 /> {{ department.name }}
                                    </ContextMenuLabel>

                                    <!-- Separator -->
                                    <ContextMenuSeparator />

                                    <!-- Edit -->
                                    <ContextMenuItem @select="editDepartmentDialog.show(department)">
                                        <Pencil /> Edit
                                    </ContextMenuItem>

                                    <!-- Delete -->
                                    <ContextMenuItem variant="destructive" @select="deleteDepartmentAlertDialog.show(department)">
                                        <Trash2 /> Delete
                                    </ContextMenuItem>
                                </ContextMenuContent>
                            </ContextMenu>

                            <!-- No departments -->
                            <TableEmpty v-if="visibleDepartments.length === 0" :colspan="1">

                                <!-- Empty directory -->
                                <Empty>
                                    <EmptyHeader>
                                        <EmptyMedia variant="icon">
                                            <Building2 />
                                        </EmptyMedia>
                                        <EmptyTitle>{{ search ? 'No matching departments' : 'No departments yet' }}</EmptyTitle>
                                        <EmptyDescription>{{ search ? 'Try a different search.' : 'Departments will appear here once added.' }}</EmptyDescription>
                                    </EmptyHeader>
                                </Empty>
                            </TableEmpty>
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    </div>

    <!-- Add department -->
    <Dialog
        :open="addDepartmentDialog.isOpen"
        :dismissible="!addDepartmentDialog.processing"
        :processing="addDepartmentDialog.processing"
        @update:open="addDepartmentDialog.setOpen">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Add department</DialogTitle>
                <DialogDescription>Enter the department name.</DialogDescription>
            </DialogHeader>

            <div>
                <form id="add-department-form" @submit.prevent="addDepartmentDialog.handleSubmit()">
                    <FieldGroup>

                        <!-- Name -->

                        <!-- Name -->
                        <Field orientation="vertical" :data-invalid="Boolean(addDepartmentDialog.errors.name)">
                            <FieldLabel for="add-department-name">Name</FieldLabel>
                            <FieldContent>

                                <!-- Name -->
                                <Input
                                    id="add-department-name"
                                    type="text"
                                    v-model="addDepartmentDialog.name"
                                    required />
                                <FieldError v-if="addDepartmentDialog.errors.name" :errors="[addDepartmentDialog.errors.name]" />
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
                <Button type="submit" form="add-department-form" variant="primary" size="default" :disabled="addDepartmentDialog.processing">
                    Save
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>

    <!-- Edit department -->
    <Dialog
        :open="editDepartmentDialog.isOpen"
        :dismissible="!editDepartmentDialog.processing"
        :processing="editDepartmentDialog.processing"
        @update:open="editDepartmentDialog.setOpen">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Edit department</DialogTitle>
                <DialogDescription>Enter the department name.</DialogDescription>
            </DialogHeader>

            <div>
                <form id="edit-department-form" @submit.prevent="editDepartmentDialog.handleSubmit()">
                    <FieldGroup>

                        <!-- Name -->
                        <Field orientation="vertical" :data-invalid="Boolean(editDepartmentDialog.errors.name)">
                            <FieldLabel for="edit-department-name">Name</FieldLabel>
                            <FieldContent>

                                <!-- Name -->
                                <Input
                                    id="edit-department-name"
                                    type="text"
                                    v-model="editDepartmentDialog.name"
                                    required />
                                <FieldError v-if="editDepartmentDialog.errors.name" :errors="[editDepartmentDialog.errors.name]" />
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
                <Button type="submit" form="edit-department-form" variant="primary" size="default" :disabled="editDepartmentDialog.processing">
                    Save
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>

    <!-- Delete department? -->
    <AlertDialog
        :open="deleteDepartmentAlertDialog.isOpen"
        :dismissible="!deleteDepartmentAlertDialog.processing"
        :processing="deleteDepartmentAlertDialog.processing"
        @update:open="deleteDepartmentAlertDialog.setOpen">
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Delete department?</AlertDialogTitle>
                <AlertDialogDescription>Delete {{ deleteDepartmentAlertDialog.name }}? This cannot be undone.</AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

                <!-- Cancel -->
                <AlertDialogCancel>Cancel</AlertDialogCancel><!-- Delete -->

                <!-- Delete -->
                <AlertDialogAction variant="destructive" :disabled="deleteDepartmentAlertDialog.processing" @click.prevent="deleteDepartmentAlertDialog.handleSubmit()">Delete</AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
</template>
