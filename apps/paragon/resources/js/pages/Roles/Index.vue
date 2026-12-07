<script setup lang="ts">
import { ShieldCheck, Pencil, Plus, Trash2 } from "@lucide/vue";
import { computed, reactive } from "vue";
import { useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "workspace-packages/ui/alert-dialog";
import { Button } from "workspace-packages/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "workspace-packages/ui/card";
import { Checkbox } from "workspace-packages/ui/checkbox";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuLabel, ContextMenuLabelContainer, ContextMenuSeparator, ContextMenuTrigger } from "workspace-packages/ui/context-menu";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel, FieldTitle } from "workspace-packages/ui/field";
import { Form } from "workspace-packages/ui/form";
import { Input } from "workspace-packages/ui/input";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "workspace-packages/ui/table";
import { deleteMethod, store, update } from "@/routes/roles";
import type { Permission, Role } from "@/types/administration";

// region --- Role State -----------------------------------------------------------------------------------------------
const props = defineProps<{
    roles: Role[]
    permissions: Permission[]
}>();

const permissionGroups = computed(function () {
    return Object.groupBy(
        props.permissions,
        function (permission) {
            return permission.module;
        },
    );
});
const roleActions = reactive({
    setPermission(ids: number[], id: number, checked: boolean): number[] {
        return checked
            ? [...ids, id]
            : ids.filter(function (permissionId) {
                    return permissionId !== id;
                });
    },

    editRole(role: Role): void {
        editRoleDialog.show({
            id: role.id,
            name: role.name,
            permissionIds: role.permissions.map(function (permission) {
                return permission.id;
            }),
        });
    },
});

const roleList = reactive({
    search: "",
    sortColumn: null as "name" | "permissions" | null,
    sortDirection: "ascending" as "ascending" | "descending",

    sort(column: "name" | "permissions"): void {
        if (roleList.sortColumn === column) {
            roleList.sortDirection = roleList.sortDirection === "ascending" ? "descending" : "ascending";
            return;
        }

        roleList.sortColumn = column;
        roleList.sortDirection = "ascending";
    },
});

const visibleRoles = computed(function () {
    const roles = props.roles.filter(function (role) {
        return role.name
            .toLowerCase()
            .includes(roleList.search
                .toLowerCase()
                .trim(),
            );
    });

    if (roleList.sortColumn === null) return roles;

    return roles.sort(function (first, second) {
        const comparison = roleList.sortColumn === "name"
            ? first.name.localeCompare(second.name)
            : first.permissions.length - second.permissions.length;

        return roleList.sortDirection === "ascending" ? comparison : -comparison;
    });
});
const newRoleDialog = useInertiaHelperForm({
    config: {
        openable: true,
        minimumLoading: true,
    },
    form: {
        name: "",
        permissionIds: [] as number[],

        handleSubmit(): void {
            if (this.processing) return;

            this.name = this.name.trim();

            this.submit();
        },

        submit(): void {
            this.post(store.url(), {
                onSuccess: function () {
                    newRoleDialog.hide();
                },
            });
        },
    },
});
const editRoleDialog = useInertiaHelperForm({
    config: {
        openable: true,
        minimumLoading: true,
    },
    form: {
        id: 0,
        name: "",
        permissionIds: [] as number[],

        handleSubmit(): void {
            if (this.processing) return;

            this.name = this.name.trim();

            this.submit();
        },

        submit(): void {
            this.put(update.url(this.id), {
                onSuccess: function () {
                    editRoleDialog.hide();
                },
            });
        },
    },
});
const deleteRoleAlertDialog = useInertiaHelperForm({
    config: {
        openable: true,
        minimumLoading: true,
    },
    form: {
        id: 0,
        name: "",

        handleSubmit(): void {
            if (this.processing) return;

            this.submit();
        },

        submit(): void {
            this.delete(deleteMethod.url(this.id), {
                onSuccess: function () {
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
                <Button type="button" variant="primary" size="default" @click="newRoleDialog.show()">
                    <Plus />
                    <span>Add role</span>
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
                            class="w-full sm:w-56"
                            v-model="roleList.search"
                            placeholder="Search roles" />
                    </CardAction>
                </CardHeader>

                <CardContent class="px-0">

                    <!-- Roles -->
                    <Table>
                        <TableHeader>
                            <TableRow>

                                <!-- Name -->
                                <TableHead sortable :sorted="roleList.sortColumn === 'name'" tabindex="0" @click="roleList.sort('name')" @keydown.enter.prevent="roleList.sort('name')" @keydown.space.prevent="roleList.sort('name')">
                                    Name
                                </TableHead>

                                <!-- Permissions -->
                                <TableHead sortable :sorted="roleList.sortColumn === 'permissions'" tabindex="0" @click="roleList.sort('permissions')" @keydown.enter.prevent="roleList.sort('permissions')" @keydown.space.prevent="roleList.sort('permissions')">
                                    Permissions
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

                                        <!-- Permissions -->
                                        <TableCell>
                                            {{ role.permissions.length }}
                                        </TableCell>
                                    </TableRow>
                                </ContextMenuTrigger>

                                <ContextMenuContent>

                                    <!-- Labels -->
                                    <ContextMenuLabelContainer>

                                        <!-- Label -->
                                        <ContextMenuLabel>
                                            <ShieldCheck />
                                            {{ role.name }}
                                        </ContextMenuLabel>
                                    </ContextMenuLabelContainer>

                                    <!-- Separator -->
                                    <ContextMenuSeparator />

                                    <!-- Edit -->
                                    <ContextMenuItem @select="roleActions.editRole(role)">
                                        <Pencil />
                                        <span>Edit</span>
                                    </ContextMenuItem>

                                    <!-- Delete -->
                                    <ContextMenuItem variant="destructive" @select="deleteRoleAlertDialog.show(role)">
                                        <Trash2 />
                                        <span>Delete</span>
                                    </ContextMenuItem>
                                </ContextMenuContent>
                            </ContextMenu>

                            <!-- No roles -->
                            <TableEmpty v-if="visibleRoles.length === 0" :colspan="2">

                                <!-- Empty directory -->
                                <Empty>
                                    <EmptyHeader>
                                        <EmptyMedia variant="icon">
                                            <ShieldCheck />
                                        </EmptyMedia>

                                        <EmptyTitle>{{ roleList.search ? 'No matching roles' : 'No roles yet' }}</EmptyTitle>
                                        <EmptyDescription>{{ roleList.search ? 'Try a different search.' : 'Roles will appear here once added.' }}</EmptyDescription>
                                    </EmptyHeader>
                                </Empty>
                            </TableEmpty>
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    </div>

    <!-- New Role Dialog -->
    <Dialog
        :open="newRoleDialog.isOpen"
        :dismissible="!newRoleDialog.processing"
        :processing="newRoleDialog.processing"
        @update:open="newRoleDialog.setOpen">
        <DialogContent class="sm:max-w-5xl">
            <DialogHeader>
                <DialogTitle>Add role</DialogTitle>
                <DialogDescription>Enter the role name.</DialogDescription>
            </DialogHeader>

            <div>
                <Form id="new-role-dialog-form" class="block" @submit.prevent="newRoleDialog.handleSubmit()">
                    <FieldGroup class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4">

                        <!-- Name -->
                        <!-- Name -->
                        <Field orientation="vertical" class="md:col-span-2 lg:col-span-4" :data-invalid="Boolean(newRoleDialog.errors.name)">
                            <FieldLabel for="new-role-dialog-form-name">Name</FieldLabel>
                            <FieldContent>

                                <!-- Name -->
                                <Input
                                    id="new-role-dialog-form-name"
                                    type="text"
                                    v-model="newRoleDialog.name"
                                    required />

                                <FieldError v-if="newRoleDialog.errors.name" :errors="[newRoleDialog.errors.name]" />
                            </FieldContent>
                        </Field>

                        <!-- Permission group -->
                        <Field v-for="(permissions, module) in permissionGroups" :key="module" orientation="vertical" :data-invalid="Boolean(newRoleDialog.errors.permissionIds)">
                            <FieldTitle class="capitalize">{{ module }}</FieldTitle>
                            <FieldContent class="gap-2">
                                <div class="flex flex-col gap-2">

                                    <!-- Permission -->
                                    <Field v-for="permission in permissions" :key="permission.id" orientation="horizontal" :data-invalid="false">
                                        <Checkbox :id="`new-role-dialog-form-permission-${permission.id}`" :model-value="newRoleDialog.permissionIds.includes(permission.id)" @update:model-value="newRoleDialog.permissionIds = roleActions.setPermission(newRoleDialog.permissionIds, permission.id, $event === true)" />

                                        <FieldContent>
                                            <FieldLabel :for="`new-role-dialog-form-permission-${permission.id}`">{{ permission.label }}</FieldLabel>
                                        </FieldContent>
                                    </Field>
                                </div>

                                <FieldError v-if="newRoleDialog.errors.permissionIds" :errors="[newRoleDialog.errors.permissionIds]" />
                            </FieldContent>
                        </Field>
                    </FieldGroup>
                </Form>
            </div>

            <DialogFooter>

                <!-- Cancel -->
                <DialogClose as-child>

                    <!-- Cancel -->
                    <Button type="button" variant="outline" size="default">
                        <span>Cancel</span>
                    </Button>
                </DialogClose>

                <!-- Save -->
                <Button type="submit" form="new-role-dialog-form" variant="primary" size="default" :disabled="newRoleDialog.processing">
                    <span>Save</span>
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>

    <!-- Edit Role Dialog -->
    <Dialog
        :open="editRoleDialog.isOpen"
        :dismissible="!editRoleDialog.processing"
        :processing="editRoleDialog.processing"
        @update:open="editRoleDialog.setOpen">
        <DialogContent class="sm:max-w-5xl">
            <DialogHeader>
                <DialogTitle>Edit role</DialogTitle>
                <DialogDescription>Enter the role name.</DialogDescription>
            </DialogHeader>

            <div>
                <Form id="edit-role-dialog-form" class="block" @submit.prevent="editRoleDialog.handleSubmit()">
                    <FieldGroup class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4">

                        <!-- Name -->
                        <!-- Name -->
                        <Field orientation="vertical" class="md:col-span-2 lg:col-span-4" :data-invalid="Boolean(editRoleDialog.errors.name)">
                            <FieldLabel for="edit-role-dialog-form-name">Name</FieldLabel>
                            <FieldContent>

                                <!-- Name -->
                                <Input
                                    id="edit-role-dialog-form-name"
                                    type="text"
                                    v-model="editRoleDialog.name"
                                    required />

                                <FieldError v-if="editRoleDialog.errors.name" :errors="[editRoleDialog.errors.name]" />
                            </FieldContent>
                        </Field>

                        <!-- Permission group -->
                        <Field v-for="(permissions, module) in permissionGroups" :key="module" orientation="vertical" :data-invalid="Boolean(editRoleDialog.errors.permissionIds)">
                            <FieldTitle class="capitalize">{{ module }}</FieldTitle>
                            <FieldContent class="gap-4!">
                                <div class="flex flex-col gap-4">

                                    <!-- Permission -->
                                    <Field v-for="permission in permissions" :key="permission.id" orientation="horizontal" :data-invalid="false">
                                        <Checkbox :id="`edit-role-dialog-form-permission-${permission.id}`" :model-value="editRoleDialog.permissionIds.includes(permission.id)" @update:model-value="editRoleDialog.permissionIds = roleActions.setPermission(editRoleDialog.permissionIds, permission.id, $event === true)" />

                                        <FieldContent>
                                            <FieldLabel :for="`edit-role-dialog-form-permission-${permission.id}`">{{ permission.label }}</FieldLabel>
                                        </FieldContent>
                                    </Field>
                                </div>

                                <FieldError v-if="editRoleDialog.errors.permissionIds" :errors="[editRoleDialog.errors.permissionIds]" />
                            </FieldContent>
                        </Field>
                    </FieldGroup>
                </Form>
            </div>

            <DialogFooter>

                <!-- Cancel -->
                <DialogClose as-child>

                    <!-- Cancel -->
                    <Button type="button" variant="outline" size="default">
                        <span>Cancel</span>
                    </Button>
                </DialogClose>

                <!-- Save -->
                <Button type="submit" form="edit-role-dialog-form" variant="primary" size="default" :disabled="editRoleDialog.processing">
                    <span>Save</span>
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
                <AlertDialogDescription>
                    Delete {{ deleteRoleAlertDialog.name }}? This cannot be undone.
                    <span v-if="deleteRoleAlertDialog.errors.name" class="text-destructive">{{ deleteRoleAlertDialog.errors.name }}</span>
                </AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

                <!-- Delete -->
                <AlertDialogAction variant="destructive" :disabled="deleteRoleAlertDialog.processing" @click.prevent="deleteRoleAlertDialog.handleSubmit()">Delete</AlertDialogAction>

                <!-- Cancel -->
                <AlertDialogCancel>Cancel</AlertDialogCancel>

                <!-- Delete -->
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
</template>

<style></style>
