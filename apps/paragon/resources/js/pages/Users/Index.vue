<script setup lang="ts">
import { Pencil, Plus, Trash2, UserRound, UsersRound } from "@lucide/vue";
import { computed, ref } from "vue";
import { useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "workspace-packages/ui/alert-dialog";
import { Button } from "workspace-packages/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "workspace-packages/ui/card";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuLabel, ContextMenuLabelContainer, ContextMenuSeparator, ContextMenuTrigger } from "workspace-packages/ui/context-menu";
import { Checkbox } from "workspace-packages/ui/checkbox";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel, FieldTitle } from "workspace-packages/ui/field";
import { Input } from "workspace-packages/ui/input";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "workspace-packages/ui/table";
import { deleteMethod, store, update } from "@/routes/users";

// region --- User Types -----------------------------------------------------------------------------------------------
type User = { id: number, name: string, email: string, roles: { id: number, name: string }[] };

// endregion

const props = defineProps<{
    users: User[]
    roles: { id: number, name: string }[]
}>();

// region --- User State -----------------------------------------------------------------------------------------------
const search = ref("");
const sortColumn = ref<"name" | "email" | "roles" | null>(null);
const sortDirection = ref<"ascending" | "descending">("ascending");

function sortUsers(column: "name" | "email" | "roles"): void {
    if (sortColumn.value === column) {
        sortDirection.value = sortDirection.value === "ascending" ? "descending" : "ascending";
        return;
    }

    sortColumn.value = column;
    sortDirection.value = "ascending";
}

function getRoleNames(user: User): string {
    return user.roles
        .map(function (role) {
            return role.name;
        })
        .join(", ") || "None";
}

const visibleUsers = computed(function () {
    const users = props.users.filter(function (user) {
        return `${user.name} ${user.email}`
            .toLowerCase()
            .includes(search.value
                .trim()
                .toLowerCase(),
            );
    });

    if (sortColumn.value === null) return users;

    return users.sort(function (first, second) {
        const firstValue = sortColumn.value === "roles" ? getRoleNames(first) : first[sortColumn.value as "name" | "email"];
        const secondValue = sortColumn.value === "roles" ? getRoleNames(second) : second[sortColumn.value as "name" | "email"];
        const comparison = firstValue.localeCompare(secondValue);

        return sortDirection.value === "ascending" ? comparison : -comparison;
    });
});

function updateRoles(ids: number[], id: number, checked: boolean): number[] {
    return checked
        ? [
                ...ids.filter(function (value) {
                    return value !== id;
                }),
                id,
            ]
        : ids.filter(function (value) {
                return value !== id;
            });
}

function editUser(user: User): void {
    editUserDialog.show({
        id: user.id,
        name: user.name,
        email: user.email,
        roleIds: user.roles.map(function (role) {
            return role.id;
        }),
    });
}

const addUserDialog = useInertiaHelperForm({
    config: {
        openable: true,
        minimumLoading: true,
    },
    form: {
        name: "",
        email: "",
        password: "",
        roleIds: [] as number[],

        handleSubmit(): void {
            if (this.processing) return;

            this.transform(function (data) {
                return {
                    ...data,
                    name: data.name.trim(),
                    email: data.email.trim(),
                };
            });
            this.submit();
        },

        submit(): void {
            this.post(store.url(), {
                onSuccess: function () {
                    addUserDialog.hide();
                },
            });
        },
    },
});
const editUserDialog = useInertiaHelperForm({
    config: {
        openable: true,
        minimumLoading: true,
    },
    form: {
        id: 0,
        name: "",
        email: "",
        roleIds: [] as number[],

        handleSubmit(): void {
            if (this.processing) return;

            this.transform(function (data) {
                return {
                    name: data.name.trim(),
                    email: data.email.trim(),
                    roleIds: data.roleIds,
                };
            });
            this.submit();
        },

        submit(): void {
            this.put(update.url(this.id), {
                onSuccess: function () {
                    editUserDialog.hide();
                },
            });
        },
    },
});
const deleteUserAlertDialog = useInertiaHelperForm({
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
                    deleteUserAlertDialog.hide();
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
                <h1 class="text-3xl font-semibold tracking-tight text-foreground">Users</h1>

                <!-- Add user -->
                <Button type="button" variant="primary" size="default" @click="addUserDialog.show()">
                    <Plus />
                    <span>Add user</span>
                </Button>
            </header>

            <!-- User directory -->
            <Card>
                <CardHeader>
                    <CardTitle class="sr-only">User directory</CardTitle>
                    <CardDescription class="sr-only">View and manage users.</CardDescription>
                    <CardAction>

                        <!-- Search users -->
                        <Input
                            id="user-search"
                            type="search"
                            class="w-full sm:w-56"
                            v-model="search"
                            placeholder="Search users" />
                    </CardAction>
                </CardHeader>

                <CardContent class="px-0">

                    <!-- Users -->
                    <Table>
                        <TableHeader>
                            <TableRow>

                                <!-- Name -->
                                <TableHead sortable :sorted="sortColumn === 'name'" tabindex="0" @click="sortUsers('name')" @keydown.enter.prevent="sortUsers('name')" @keydown.space.prevent="sortUsers('name')">
                                    Name
                                </TableHead>

                                <!-- Email -->
                                <TableHead sortable :sorted="sortColumn === 'email'" tabindex="0" @click="sortUsers('email')" @keydown.enter.prevent="sortUsers('email')" @keydown.space.prevent="sortUsers('email')">
                                    Email
                                </TableHead>

                                <!-- Roles -->
                                <TableHead sortable :sorted="sortColumn === 'roles'" tabindex="0" @click="sortUsers('roles')" @keydown.enter.prevent="sortUsers('roles')" @keydown.space.prevent="sortUsers('roles')">
                                    Roles
                                </TableHead>
                            </TableRow>
                        </TableHeader>

                        <TableBody>

                            <!-- Users -->
                            <ContextMenu v-for="user in visibleUsers" :key="user.id">
                                <ContextMenuTrigger as-child>
                                    <TableRow>

                                        <!-- Name -->
                                        <TableCell>
                                            {{ user.name }}
                                        </TableCell>

                                        <!-- Email -->
                                        <TableCell>
                                            {{ user.email }}
                                        </TableCell>

                                        <!-- Roles -->
                                        <TableCell>
                                            {{ getRoleNames(user) }}
                                        </TableCell>
                                    </TableRow>
                                </ContextMenuTrigger>

                                <ContextMenuContent>

                                    <!-- Labels -->
                                    <ContextMenuLabelContainer>

                                        <!-- Label -->
                                        <ContextMenuLabel>
                                            <UserRound />
                                            {{ user.name }}
                                        </ContextMenuLabel>
                                    </ContextMenuLabelContainer>

                                    <!-- Separator -->
                                    <ContextMenuSeparator />

                                    <!-- Edit -->
                                    <ContextMenuItem @select="editUser(user)">
                                        <Pencil />
                                        <span>Edit</span>
                                    </ContextMenuItem>

                                    <!-- Delete -->
                                    <ContextMenuItem variant="destructive" @select="deleteUserAlertDialog.show({id: user.id, name: user.name})">
                                        <Trash2 />
                                        <span>Delete</span>
                                    </ContextMenuItem>
                                </ContextMenuContent>
                            </ContextMenu>

                            <!-- No users -->
                            <TableEmpty v-if="visibleUsers.length === 0" :colspan="3">

                                <!-- Empty directory -->
                                <Empty>
                                    <EmptyHeader>
                                        <EmptyMedia variant="icon">
                                            <UsersRound />
                                        </EmptyMedia>

                                        <EmptyTitle>{{ search ? 'No matching users' : 'No users yet' }}</EmptyTitle>
                                        <EmptyDescription>{{ search ? 'Try a different search.' : 'Users will appear here once added.' }}</EmptyDescription>
                                    </EmptyHeader>
                                </Empty>
                            </TableEmpty>
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    </div>

    <!-- Add User Dialog -->
    <Dialog
        :open="addUserDialog.isOpen"
        :dismissible="!addUserDialog.processing"
        :processing="addUserDialog.processing"
        @update:open="addUserDialog.setOpen">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Add user</DialogTitle>
                <DialogDescription>Enter the account details and select its access.</DialogDescription>
            </DialogHeader>

            <div>
                <form id="add-user-form" @submit.prevent="addUserDialog.handleSubmit()">
                    <FieldGroup>

                        <!-- Name -->
                        <!-- Name -->
                        <Field orientation="vertical" :data-invalid="Boolean(addUserDialog.errors.name)">
                            <FieldLabel for="add-user-name">Name</FieldLabel>
                            <FieldContent>
                                <Input
                                    id="add-user-name"
                                    type="text"
                                    v-model="addUserDialog.name"
                                    required />

                                <FieldError v-if="addUserDialog.errors.name" :errors="[addUserDialog.errors.name]" />
                            </FieldContent>
                        </Field>

                        <!-- Email -->
                        <!-- Email -->
                        <Field orientation="vertical" :data-invalid="Boolean(addUserDialog.errors.email)">
                            <FieldLabel for="add-user-email">Email</FieldLabel>
                            <FieldContent>
                                <Input
                                    id="add-user-email"
                                    type="email"
                                    v-model="addUserDialog.email"
                                    required />

                                <FieldError v-if="addUserDialog.errors.email" :errors="[addUserDialog.errors.email]" />
                            </FieldContent>
                        </Field>

                        <!-- Password -->
                        <!-- Password -->
                        <Field orientation="vertical" :data-invalid="Boolean(addUserDialog.errors.password)">
                            <FieldLabel for="add-user-password">Password</FieldLabel>
                            <FieldContent>
                                <Input
                                    id="add-user-password"
                                    type="password"
                                    v-model="addUserDialog.password"
                                    required
                                    autocomplete="new-password" />

                                <FieldError v-if="addUserDialog.errors.password" :errors="[addUserDialog.errors.password]" />
                            </FieldContent>
                        </Field>

                        <!-- Roles -->
                        <!-- Roles -->
                        <Field orientation="vertical" :data-invalid="Boolean(addUserDialog.errors.roleIds)">
                            <FieldTitle>Roles</FieldTitle>
                            <FieldContent>
                                <div>

                                    <!-- Role -->
                                    <Field v-for="role in props.roles" :key="role.id" orientation="horizontal" :data-invalid="false">

                                        <!-- Role -->
                                        <Checkbox :id="`add-role-${role.id}`" :model-value="addUserDialog.roleIds.includes(role.id)" @update:model-value="addUserDialog.roleIds = updateRoles(addUserDialog.roleIds, role.id, $event === true)" />

                                        <FieldContent>
                                            <FieldLabel :for="`add-role-${role.id}`">{{ role.name }}</FieldLabel>
                                        </FieldContent>
                                    </Field>

                                    <p v-if="props.roles.length === 0" class="text-sm text-foreground-muted">No roles available.</p>
                                </div>

                                <FieldError v-if="addUserDialog.errors.roleIds" :errors="[addUserDialog.errors.roleIds]" />
                            </FieldContent>
                        </Field>
                    </FieldGroup>
                </form>
            </div>

            <DialogFooter>

                <!-- Cancel -->
                <DialogClose as-child>
                    <Button type="button" variant="outline" size="default">
                        <span>Cancel</span>
                    </Button>
                </DialogClose>

                <!-- Save -->
                <!-- Save -->
                <Button type="submit" form="add-user-form" variant="primary" size="default" :disabled="addUserDialog.processing">
                    <span>Save</span>
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>

    <!-- Edit User Dialog -->
    <Dialog
        :open="editUserDialog.isOpen"
        :dismissible="!editUserDialog.processing"
        :processing="editUserDialog.processing"
        @update:open="editUserDialog.setOpen">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Edit user</DialogTitle>
                <DialogDescription>Update the account details and access.</DialogDescription>
            </DialogHeader>

            <div>
                <form id="edit-user-form" @submit.prevent="editUserDialog.handleSubmit()">
                    <FieldGroup>

                        <!-- Name -->
                        <!-- Name -->
                        <Field orientation="vertical" :data-invalid="Boolean(editUserDialog.errors.name)">
                            <FieldLabel for="edit-user-name">Name</FieldLabel>
                            <FieldContent>
                                <Input
                                    id="edit-user-name"
                                    type="text"
                                    v-model="editUserDialog.name"
                                    required />

                                <FieldError v-if="editUserDialog.errors.name" :errors="[editUserDialog.errors.name]" />
                            </FieldContent>
                        </Field>

                        <!-- Email -->
                        <!-- Email -->
                        <Field orientation="vertical" :data-invalid="Boolean(editUserDialog.errors.email)">
                            <FieldLabel for="edit-user-email">Email</FieldLabel>
                            <FieldContent>
                                <Input
                                    id="edit-user-email"
                                    type="email"
                                    v-model="editUserDialog.email"
                                    required />

                                <FieldError v-if="editUserDialog.errors.email" :errors="[editUserDialog.errors.email]" />
                            </FieldContent>
                        </Field>

                        <!-- Roles -->
                        <!-- Roles -->
                        <Field orientation="vertical" :data-invalid="Boolean(editUserDialog.errors.roleIds)">
                            <FieldTitle>Roles</FieldTitle>
                            <FieldContent>
                                <div>

                                    <!-- Role -->
                                    <Field v-for="role in props.roles" :key="role.id" orientation="horizontal" :data-invalid="false">

                                        <!-- Role -->
                                        <Checkbox :id="`edit-role-${role.id}`" :model-value="editUserDialog.roleIds.includes(role.id)" @update:model-value="editUserDialog.roleIds = updateRoles(editUserDialog.roleIds, role.id, $event === true)" />

                                        <FieldContent>
                                            <FieldLabel :for="`edit-role-${role.id}`">{{ role.name }}</FieldLabel>
                                        </FieldContent>
                                    </Field>

                                    <p v-if="props.roles.length === 0" class="text-sm text-foreground-muted">No roles available.</p>
                                </div>

                                <FieldError v-if="editUserDialog.errors.roleIds" :errors="[editUserDialog.errors.roleIds]" />
                            </FieldContent>
                        </Field>
                    </FieldGroup>
                </form>
            </div>

            <DialogFooter>

                <!-- Cancel -->
                <DialogClose as-child>
                    <Button type="button" variant="outline" size="default">
                        <span>Cancel</span>
                    </Button>
                </DialogClose>

                <!-- Save -->
                <!-- Save -->
                <Button type="submit" form="edit-user-form" variant="primary" size="default" :disabled="editUserDialog.processing">
                    <span>Save</span>
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>

    <!-- Delete user? -->
    <AlertDialog
        :open="deleteUserAlertDialog.isOpen"
        :dismissible="!deleteUserAlertDialog.processing"
        :processing="deleteUserAlertDialog.processing"
        @update:open="deleteUserAlertDialog.setOpen">
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Delete user?</AlertDialogTitle>
                <AlertDialogDescription>
                    Delete {{ deleteUserAlertDialog.name }}? This cannot be undone.
                    <span v-if="deleteUserAlertDialog.errors.id" class="text-destructive">{{ deleteUserAlertDialog.errors.id }}</span>
                </AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

                <!-- Delete -->
                <AlertDialogAction variant="destructive" :disabled="deleteUserAlertDialog.processing" @click.prevent="deleteUserAlertDialog.handleSubmit()">
                    Delete
                </AlertDialogAction>

                <!-- Cancel -->
                <AlertDialogCancel>Cancel</AlertDialogCancel>

                <!-- Delete -->
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
</template>

<style></style>
