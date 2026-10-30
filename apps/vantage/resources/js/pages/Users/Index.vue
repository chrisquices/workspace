<script setup lang="ts">
import {Pencil, Plus, Trash2, UserRound, UsersRound} from '@lucide/vue';
import {computed, ref} from 'vue';
import {useInertiaHelperForm} from 'workspace-packages/inertia-helper';
import {AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle} from 'workspace-packages/ui/alert-dialog';
import {Button} from 'workspace-packages/ui/button';
import {Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle} from 'workspace-packages/ui/card';
import {ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuLabel, ContextMenuSeparator, ContextMenuTrigger} from 'workspace-packages/ui/context-menu';
import {Checkbox} from 'workspace-packages/ui/checkbox';
import {Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from 'workspace-packages/ui/dialog';
import {Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle} from 'workspace-packages/ui/empty';
import {Field, FieldContent, FieldError, FieldGroup, FieldLabel, FieldTitle} from 'workspace-packages/ui/field';
import {Input} from 'workspace-packages/ui/input';
import {NativeSelect, NativeSelectOption} from 'workspace-packages/ui/native-select';
import {Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow} from 'workspace-packages/ui/table';
import {deleteMethod, store, update} from '@/routes/users';

// region --- User Types -------------------------------------------------------------------------------------------------------------------
type User = {id: number; name: string; email: string; roles: {id: number; name: string}[]; staff: {uid: string} | null};

// endregion

const props = defineProps<{users: User[]; roles: {id: number; name: string}[]; staff: {uid: string; name: string; last_name: string; user_id: number | null}[]}>();

// region --- User State -------------------------------------------------------------------------------------------------------------------
const search = ref('');
const sortColumn = ref<'name' | 'email' | 'roles' | null>(null);
const sortDirection = ref<'ascending' | 'descending'>('ascending');

function sortUsers(column: 'name' | 'email' | 'roles'): void {
    if (sortColumn.value === column) {
        sortDirection.value = sortDirection.value === 'ascending' ? 'descending' : 'ascending';

        return;
    }

    sortColumn.value = column;
    sortDirection.value = 'ascending';
}

function getRoleNames(user: User): string {
    return user.roles.map(function (role) {
        return role.name;
    }).join(', ') || 'None';
}

const visibleUsers = computed(function () {
    const users = props.users.filter(function (user) {
        return `${user.name} ${user.email}`.toLowerCase().includes(search.value.trim().toLowerCase());
    });

    if (sortColumn.value === null) return users;

    return users.sort(function (first, second) {
        const firstValue = sortColumn.value === 'roles' ? getRoleNames(first) : first[sortColumn.value as 'name' | 'email'];
        const secondValue = sortColumn.value === 'roles' ? getRoleNames(second) : second[sortColumn.value as 'name' | 'email'];
        const comparison = firstValue.localeCompare(secondValue);

        return sortDirection.value === 'ascending' ? comparison : -comparison;
    });
});

function updateRoles(ids: number[], id: number, checked: boolean): number[] {
    return checked ? [...ids.filter(function (value) {
return value !== id;
}), id] : ids.filter(function (value) {
return value !== id;
});
}

function editUser(user: User): void {
    editUserDialog.show({id: user.id, name: user.name, email: user.email, role_ids: user.roles.map(function (role) {
return role.id;
}), staff_uid: user.staff?.uid ?? ''});
}

const addUserDialog = useInertiaHelperForm({
    config: {openable: true, minimumLoading: true},
    form: {
        name: '',
        email: '',
        password: '',
        role_ids: [] as number[],
        staff_uid: '',

        handleSubmit(): void {
            if (this.processing) return;
            this.transform(function (data) {
return {...data, name: data.name.trim(), email: data.email.trim(), staff_uid: data.staff_uid || null};
});
            this.submit();
        },

        submit(): void {
            this.post(store.url(), {
                onSuccess() {
addUserDialog.hide();
}
            });
        },
    },
});

const editUserDialog = useInertiaHelperForm({
    config: {openable: true, minimumLoading: true},
    form: {
        id: 0,
        name: '',
        email: '',
        role_ids: [] as number[],
        staff_uid: '',

        handleSubmit(): void {
            if (this.processing) return;
            this.transform(function (data) {
return {name: data.name.trim(), email: data.email.trim(), role_ids: data.role_ids, staff_uid: data.staff_uid || null};
});
            this.submit();
        },

        submit(): void {
            this.put(update.url(this.id), {
                onSuccess() {
editUserDialog.hide();
}
            });
        },
    },
});

const deleteUserAlertDialog = useInertiaHelperForm({
    config: {openable: true, minimumLoading: true},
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
deleteUserAlertDialog.hide();
}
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
          <Plus/> Add user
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
              v-model="search"
              placeholder="Search users"
              class="w-full sm:w-56" />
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

                  <!-- Label -->
                  <ContextMenuLabel>
                    <UserRound/> {{ user.name }}
                  </ContextMenuLabel>

                  <!-- Separator -->
                  <ContextMenuSeparator/>

                  <!-- Edit -->
                  <ContextMenuItem @select="editUser(user)">
                    <Pencil/> Edit
                  </ContextMenuItem>

                  <!-- Delete -->
                  <ContextMenuItem variant="destructive" @select="deleteUserAlertDialog.show({id: user.id, name: user.name})">
                    <Trash2/> Delete
                  </ContextMenuItem>
                </ContextMenuContent>
              </ContextMenu>

              <!-- No users -->
              <TableEmpty v-if="visibleUsers.length === 0" :colspan="3">

                <!-- Empty directory -->
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                  <UsersRound/>
              </EmptyMedia><EmptyTitle>{{ search ? 'No matching users' : 'No users yet' }}</EmptyTitle><EmptyDescription>{{ search ? 'Try a different search.' : 'Users will appear here once added.' }}</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              </TableEmpty>
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  </div>

  <!-- Add user -->
  <Dialog
    :open="addUserDialog.isOpen"
    :dismissible="!addUserDialog.processing"
    :processing="addUserDialog.processing"
    @update:open="addUserDialog.setOpen">
    <DialogContent>
      <DialogHeader><DialogTitle>Add user</DialogTitle><DialogDescription>Enter the account details and select its access.</DialogDescription></DialogHeader>

      <div>
        <form id="add-user-form" @submit.prevent="addUserDialog.handleSubmit()">
          <FieldGroup>

        <!-- Name -->

        <!-- Name -->
        <Field orientation="vertical" :data-invalid="Boolean(addUserDialog.errors.name)">
            <FieldLabel for="add-user-name">Name</FieldLabel><FieldContent>
                <Input
                    id="add-user-name"
                    type="text"
                    v-model="addUserDialog.name"
                    required /><FieldError v-if="addUserDialog.errors.name" :errors="[addUserDialog.errors.name]"/>
            </FieldContent>
        </Field>

        <!-- Email -->

        <!-- Email -->
        <Field orientation="vertical" :data-invalid="Boolean(addUserDialog.errors.email)">
            <FieldLabel for="add-user-email">Email</FieldLabel><FieldContent>
                <Input
                    id="add-user-email"
                    type="email"
                    v-model="addUserDialog.email"
                    required /><FieldError v-if="addUserDialog.errors.email" :errors="[addUserDialog.errors.email]"/>
            </FieldContent>
        </Field>

        <!-- Password -->

        <!-- Password -->
        <Field orientation="vertical" :data-invalid="Boolean(addUserDialog.errors.password)">
            <FieldLabel for="add-user-password">Password</FieldLabel><FieldContent>
                <Input
                    id="add-user-password"
                    type="password"
                    v-model="addUserDialog.password"
                    required
                    autocomplete="new-password" /><FieldError v-if="addUserDialog.errors.password" :errors="[addUserDialog.errors.password]"/>
            </FieldContent>
        </Field>

        <!-- Staff -->

        <!-- Staff member (optional) -->
        <Field orientation="vertical" :data-invalid="Boolean(addUserDialog.errors.staff_uid)">
          <FieldLabel for="add-user-staff">Staff member (optional)</FieldLabel>
          <FieldContent>
            <div>

              <!-- Staff member -->
              <NativeSelect id="add-user-staff" v-model="addUserDialog.staff_uid">
                <NativeSelectOption value="">None</NativeSelectOption>
                <NativeSelectOption v-for="person in props.staff.filter(function (person) {return person.user_id === null;})" :key="person.uid" :value="person.uid">{{ person.name }} {{ person.last_name }}</NativeSelectOption>
              </NativeSelect>
            </div>
            <FieldError v-if="addUserDialog.errors.staff_uid" :errors="[addUserDialog.errors.staff_uid]"/>
          </FieldContent>
        </Field>

        <!-- Roles -->

        <!-- Roles -->
        <Field orientation="vertical" :data-invalid="Boolean(addUserDialog.errors.role_ids)">
          <FieldTitle>Roles</FieldTitle>
          <FieldContent>
            <div>

              <!-- Role -->
              <Field v-for="role in props.roles" :key="role.id" orientation="horizontal" :data-invalid="false">

                <!-- Role -->
                <Checkbox :id="`add-role-${role.id}`" :model-value="addUserDialog.role_ids.includes(role.id)" @update:model-value="addUserDialog.role_ids = updateRoles(addUserDialog.role_ids, role.id, $event === true)"/>
                <FieldContent><FieldLabel :for="`add-role-${role.id}`">{{ role.name }}</FieldLabel></FieldContent>
              </Field>
              <p v-if="props.roles.length === 0" class="text-sm text-foreground-muted">No roles available.</p>
            </div>
            <FieldError v-if="addUserDialog.errors.role_ids" :errors="[addUserDialog.errors.role_ids]"/>
          </FieldContent>
        </Field>
      </FieldGroup>
        </form>
      </div>

      <DialogFooter>

        <!-- Cancel -->
        <DialogClose as-child>
          <Button type="button" variant="outline" size="default">
          Cancel
      </Button>
        </DialogClose><!-- Save -->

      <!-- Save -->
      <Button type="submit" form="add-user-form" variant="primary" size="default" :disabled="addUserDialog.processing">
          Save
      </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>

  <!-- Edit user -->
  <Dialog
    :open="editUserDialog.isOpen"
    :dismissible="!editUserDialog.processing"
    :processing="editUserDialog.processing"
    @update:open="editUserDialog.setOpen">
    <DialogContent>
      <DialogHeader><DialogTitle>Edit user</DialogTitle><DialogDescription>Update the account details and access.</DialogDescription></DialogHeader>

      <div>
        <form id="edit-user-form" @submit.prevent="editUserDialog.handleSubmit()">
          <FieldGroup>

        <!-- Name -->

        <!-- Name -->
        <Field orientation="vertical" :data-invalid="Boolean(editUserDialog.errors.name)">
            <FieldLabel for="edit-user-name">Name</FieldLabel><FieldContent>
                <Input
                    id="edit-user-name"
                    type="text"
                    v-model="editUserDialog.name"
                    required /><FieldError v-if="editUserDialog.errors.name" :errors="[editUserDialog.errors.name]"/>
            </FieldContent>
        </Field>

        <!-- Email -->

        <!-- Email -->
        <Field orientation="vertical" :data-invalid="Boolean(editUserDialog.errors.email)">
            <FieldLabel for="edit-user-email">Email</FieldLabel><FieldContent>
                <Input
                    id="edit-user-email"
                    type="email"
                    v-model="editUserDialog.email"
                    required /><FieldError v-if="editUserDialog.errors.email" :errors="[editUserDialog.errors.email]"/>
            </FieldContent>
        </Field>

        <!-- Staff -->

        <!-- Staff member (optional) -->
        <Field orientation="vertical" :data-invalid="Boolean(editUserDialog.errors.staff_uid)">
          <FieldLabel for="edit-user-staff">Staff member (optional)</FieldLabel>
          <FieldContent>
            <div>

              <!-- Staff member -->
              <NativeSelect id="edit-user-staff" v-model="editUserDialog.staff_uid">
                <NativeSelectOption value="">None</NativeSelectOption>
                <NativeSelectOption v-for="person in props.staff.filter(function (person) {return person.user_id === null || person.user_id === editUserDialog.id;})" :key="person.uid" :value="person.uid">{{ person.name }} {{ person.last_name }}</NativeSelectOption>
              </NativeSelect>
            </div>
            <FieldError v-if="editUserDialog.errors.staff_uid" :errors="[editUserDialog.errors.staff_uid]"/>
          </FieldContent>
        </Field>

        <!-- Roles -->

        <!-- Roles -->
        <Field orientation="vertical" :data-invalid="Boolean(editUserDialog.errors.role_ids)">
          <FieldTitle>Roles</FieldTitle>
          <FieldContent>
            <div>

              <!-- Role -->
              <Field v-for="role in props.roles" :key="role.id" orientation="horizontal" :data-invalid="false">

                <!-- Role -->
                <Checkbox :id="`edit-role-${role.id}`" :model-value="editUserDialog.role_ids.includes(role.id)" @update:model-value="editUserDialog.role_ids = updateRoles(editUserDialog.role_ids, role.id, $event === true)"/>
                <FieldContent><FieldLabel :for="`edit-role-${role.id}`">{{ role.name }}</FieldLabel></FieldContent>
              </Field>
              <p v-if="props.roles.length === 0" class="text-sm text-foreground-muted">No roles available.</p>
            </div>
            <FieldError v-if="editUserDialog.errors.role_ids" :errors="[editUserDialog.errors.role_ids]"/>
          </FieldContent>
        </Field>
      </FieldGroup>
        </form>
      </div>

      <DialogFooter>

        <!-- Cancel -->
        <DialogClose as-child>
          <Button type="button" variant="outline" size="default">
          Cancel
      </Button>
        </DialogClose><!-- Save -->

      <!-- Save -->
      <Button type="submit" form="edit-user-form" variant="primary" size="default" :disabled="editUserDialog.processing">
          Save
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
      <AlertDialogHeader><AlertDialogTitle>Delete user?</AlertDialogTitle><AlertDialogDescription>Delete {{ deleteUserAlertDialog.name }}? This cannot be undone. <span v-if="deleteUserAlertDialog.errors.id" class="text-destructive">{{ deleteUserAlertDialog.errors.id }}</span></AlertDialogDescription></AlertDialogHeader>

      <AlertDialogFooter>

        <!-- Cancel -->

      <!-- Cancel -->
      <AlertDialogCancel>Cancel</AlertDialogCancel><!-- Delete -->

      <!-- Delete -->
      <AlertDialogAction variant="destructive" :disabled="deleteUserAlertDialog.processing" @click.prevent="deleteUserAlertDialog.handleSubmit()">Delete</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
