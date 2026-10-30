<script setup lang="ts">
import { ShieldCheck, Pencil, Plus, Trash2 } from '@lucide/vue';
import { computed, ref } from 'vue';
import { useInertiaHelperForm } from 'workspace-packages/inertia-helper';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from 'workspace-packages/ui/alert-dialog';
import { Button } from 'workspace-packages/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from 'workspace-packages/ui/card';
import { Checkbox } from 'workspace-packages/ui/checkbox';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuLabel, ContextMenuSeparator, ContextMenuTrigger } from 'workspace-packages/ui/context-menu';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from 'workspace-packages/ui/dialog';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from 'workspace-packages/ui/empty';
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel, FieldTitle } from 'workspace-packages/ui/field';
import { Input } from 'workspace-packages/ui/input';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from 'workspace-packages/ui/table';
import { deleteMethod, store, update } from '@/routes/roles';

// region --- Role State -------------------------------------------------------------------------------------------------------------------
type Permission = { id: number; name: string; module: string };
type Role = { id: number; name: string; permissions: Permission[] };
const props = defineProps<{ roles: Role[]; permissions: Permission[] }>();

const permissionGroups = computed(function () {
    return Object.groupBy(props.permissions, function (permission) {
 return permission.module; 
});
});

function setPermission(ids: number[], id: number, checked: boolean): number[] {
    return checked ? [...ids, id] : ids.filter(function (permissionId) {
 return permissionId !== id; 
});
}

function editRole(role: Role): void {
    editRoleDialog.show({ id: role.id, name: role.name, permission_ids: role.permissions.map(function (permission) {
 return permission.id; 
}) });
}

const search = ref('');
const visibleRoles = computed(function () {
    return props.roles.filter(function (role) {
        return role.name.toLowerCase().includes(search.value.toLowerCase().trim());
    });
});

const addRoleDialog = useInertiaHelperForm({
    config: { openable: true, minimumLoading: true },
    form: {
        name: '',
        permission_ids: [] as number[],

        handleSubmit(): void {
            if (this.processing) return;
            this.name = this.name.trim();
            this.submit();
        },

        submit(): void {
            this.post(store.url(), {
                onSuccess() {
                    addRoleDialog.hide();
                },
            });
        },
    },
});

const editRoleDialog = useInertiaHelperForm({
    config: { openable: true, minimumLoading: true },
    form: {
        id: 0,
        name: '',
        permission_ids: [] as number[],

        handleSubmit(): void {
            if (this.processing) return;
            this.name = this.name.trim();
            this.submit();
        },

        submit(): void {
            this.put(update.url(this.id), {
                onSuccess() {
                    editRoleDialog.hide();
                },
            });
        },
    },
});

const deleteRoleAlertDialog = useInertiaHelperForm({
    config: { openable: true, minimumLoading: true },
    form: {
        id: 0,
        name: '',

        handleSubmit(): void {
            if (this.processing) return;
            this.submit();
        },

        submit(): void {
            this.delete(deleteMethod.url(this.id), {
                onSuccess() {
                    deleteRoleAlertDialog.hide();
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
                <h1 class="text-3xl font-semibold tracking-tight text-foreground">Roles</h1>

                <!-- Add role -->
                <Button type="button" variant="primary" size="default" @click="addRoleDialog.show()">
                    <Plus />
                    Add role
                </Button>
            </header>

            <!-- Role directory -->
            <Card>
                <CardHeader>
                    <CardTitle class="sr-only">Role directory</CardTitle>
                    <CardDescription class="sr-only">View and manage roles.</CardDescription>
                    <CardAction>

                        <!-- Search roles -->
                        <Input
                            id="role-search"
                            type="search"
                            v-model="search"
                            placeholder="Search roles"
                            class="w-full sm:w-56" />
                    </CardAction>
                </CardHeader>

                <CardContent class="px-0">

                    <!-- Roles -->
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

                            <!-- Roles -->
                            <ContextMenu v-for="role in visibleRoles" :key="role.id">
                                <ContextMenuTrigger as-child>
                                    <TableRow>

                                        <!-- Name -->
                                        <TableCell>
                                            {{ role.name }}
                                        </TableCell>
                                    </TableRow>
                                </ContextMenuTrigger>

                                <ContextMenuContent>

                                    <!-- Label -->
                                    <ContextMenuLabel>
                                        <ShieldCheck /> {{ role.name }}
                                    </ContextMenuLabel>

                                    <!-- Separator -->
                                    <ContextMenuSeparator />

                                    <!-- Edit -->
                                    <ContextMenuItem @select="editRole(role)">
                                        <Pencil /> Edit
                                    </ContextMenuItem>

                                    <!-- Delete -->
                                    <ContextMenuItem variant="destructive" @select="deleteRoleAlertDialog.show(role)">
                                        <Trash2 /> Delete
                                    </ContextMenuItem>
                                </ContextMenuContent>
                            </ContextMenu>

                            <!-- No roles -->
                            <TableEmpty v-if="visibleRoles.length === 0" :colspan="1">

                                <!-- Empty directory -->
                                <Empty>
                                    <EmptyHeader>
                                        <EmptyMedia variant="icon">
                                            <ShieldCheck />
                                        </EmptyMedia>
                                        <EmptyTitle>{{ search ? 'No matching roles' : 'No roles yet' }}</EmptyTitle>
                                        <EmptyDescription>{{ search ? 'Try a different search.' : 'Roles will appear here once added.' }}</EmptyDescription>
                                    </EmptyHeader>
                                </Empty>
                            </TableEmpty>
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    </div>

    <!-- Add role -->
    <Dialog
        :open="addRoleDialog.isOpen"
        :dismissible="!addRoleDialog.processing"
        :processing="addRoleDialog.processing"
        @update:open="addRoleDialog.setOpen">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Add role</DialogTitle>
                <DialogDescription>Enter the role name.</DialogDescription>
            </DialogHeader>

            <div>
                <form id="add-role-form" @submit.prevent="addRoleDialog.handleSubmit()">
                    <FieldGroup>

                        <!-- Name -->

                        <!-- Name -->
                        <Field orientation="vertical" :data-invalid="Boolean(addRoleDialog.errors.name)">
                            <FieldLabel for="add-role-name">Name</FieldLabel>
                            <FieldContent>

                                <!-- Name -->
                                <Input
                                    id="add-role-name"
                                    type="text"
                                    v-model="addRoleDialog.name"
                                    required />
                                <FieldError v-if="addRoleDialog.errors.name" :errors="[addRoleDialog.errors.name]" />
                            </FieldContent>
                        </Field>

                        <!-- Permission group -->
                        <Field v-for="(permissions, module) in permissionGroups" :key="module" orientation="vertical" :data-invalid="Boolean(addRoleDialog.errors.permission_ids)">
                            <FieldTitle class="capitalize">{{ module }}</FieldTitle>
                            <FieldContent>
                                <div>

                                <!-- Permission -->
                                <Field v-for="permission in permissions" :key="permission.id" orientation="horizontal" :data-invalid="false">

                                    <!-- Permission -->
                                    <Checkbox :id="`add-permission-${permission.id}`" :checked="addRoleDialog.permission_ids.includes(permission.id)" @update:checked="addRoleDialog.permission_ids = setPermission(addRoleDialog.permission_ids, permission.id, $event === true)" />
                                    <FieldContent><FieldLabel :for="`add-permission-${permission.id}`">{{ permission.name }}</FieldLabel></FieldContent>
                                </Field>
                                </div>
                                <FieldError v-if="addRoleDialog.errors.permission_ids" :errors="[addRoleDialog.errors.permission_ids]" />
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
                <Button type="submit" form="add-role-form" variant="primary" size="default" :disabled="addRoleDialog.processing">
                    Save
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>

    <!-- Edit role -->
    <Dialog
        :open="editRoleDialog.isOpen"
        :dismissible="!editRoleDialog.processing"
        :processing="editRoleDialog.processing"
        @update:open="editRoleDialog.setOpen">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Edit role</DialogTitle>
                <DialogDescription>Enter the role name.</DialogDescription>
            </DialogHeader>

            <div>
                <form id="edit-role-form" @submit.prevent="editRoleDialog.handleSubmit()">
                    <FieldGroup>

                        <!-- Name -->

                        <!-- Name -->
                        <Field orientation="vertical" :data-invalid="Boolean(editRoleDialog.errors.name)">
                            <FieldLabel for="edit-role-name">Name</FieldLabel>
                            <FieldContent>

                                <!-- Name -->
                                <Input
                                    id="edit-role-name"
                                    type="text"
                                    v-model="editRoleDialog.name"
                                    required />
                                <FieldError v-if="editRoleDialog.errors.name" :errors="[editRoleDialog.errors.name]" />
                            </FieldContent>
                        </Field>

                        <!-- Permission group -->
                        <Field v-for="(permissions, module) in permissionGroups" :key="module" orientation="vertical" :data-invalid="Boolean(editRoleDialog.errors.permission_ids)">
                            <FieldTitle class="capitalize">{{ module }}</FieldTitle>
                            <FieldContent>
                                <div>

                                <!-- Permission -->
                                <Field v-for="permission in permissions" :key="permission.id" orientation="horizontal" :data-invalid="false">

                                    <!-- Permission -->
                                    <Checkbox :id="`edit-permission-${permission.id}`" :checked="editRoleDialog.permission_ids.includes(permission.id)" @update:checked="editRoleDialog.permission_ids = setPermission(editRoleDialog.permission_ids, permission.id, $event === true)" />
                                    <FieldContent><FieldLabel :for="`edit-permission-${permission.id}`">{{ permission.name }}</FieldLabel></FieldContent>
                                </Field>
                                </div>
                                <FieldError v-if="editRoleDialog.errors.permission_ids" :errors="[editRoleDialog.errors.permission_ids]" />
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
                <Button type="submit" form="edit-role-form" variant="primary" size="default" :disabled="editRoleDialog.processing">
                    Save
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>

    <!-- Delete role? -->
    <AlertDialog
        :open="deleteRoleAlertDialog.isOpen"
        :dismissible="!deleteRoleAlertDialog.processing"
        :processing="deleteRoleAlertDialog.processing"
        @update:open="deleteRoleAlertDialog.setOpen">
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Delete role?</AlertDialogTitle>
                <AlertDialogDescription>Delete {{ deleteRoleAlertDialog.name }}? This cannot be undone. <span v-if="deleteRoleAlertDialog.errors.name" class="text-destructive">{{ deleteRoleAlertDialog.errors.name }}</span></AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

                <!-- Cancel -->

                <!-- Cancel -->
                <AlertDialogCancel>Cancel</AlertDialogCancel><!-- Delete -->

                <!-- Delete -->
                <AlertDialogAction variant="destructive" :disabled="deleteRoleAlertDialog.processing" @click.prevent="deleteRoleAlertDialog.handleSubmit()">Delete</AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
</template>
