<script setup lang="ts">
import {Head, Link} from '@inertiajs/vue3';
import {ArrowLeft, File, Folder, RotateCcw, Trash2} from '@lucide/vue';
import {toastFirstValidationError, useInertiaHelperForm} from 'workspace-packages/inertia-helper';
import {AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle} from 'workspace-packages/ui/alert-dialog';
import {Button} from 'workspace-packages/ui/button';
import {Empty, EmptyHeader, EmptyMedia, EmptyTitle} from 'workspace-packages/ui/empty';
import {Page, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingActions, PageSectionHeadingTitle} from 'workspace-packages/ui/page';
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from 'workspace-packages/ui/table';
import {purge, restore} from '@/actions/App/Http/Controllers/FileController';
import {index as libraryIndex} from '@/actions/App/Http/Controllers/LibraryController';

defineProps<{
  items: {uid: string; name: string; folder: boolean; deletedAt: string | null}[];
}>();

const restoreForm = useInertiaHelperForm({
  config: {openable: false, minimumLoading: false},
  form: {
    handleSubmit(uid: string): void {
      if (this.processing) return;

      this.patch(restore(uid).url, {
        only: ['items'],
        preserveScroll: true,
        showProgress: false,
        onError: toastFirstValidationError,
      });
    },
  },
});

const purgeForm = useInertiaHelperForm({
  config: {openable: true, minimumLoading: false},
  form: {
    uid: '',
    name: '',

    handleSubmit(): void {
      if (this.processing) return;

      this.transform(() => ({})).delete(purge(this.uid).url, {
        only: ['items'],
        preserveScroll: true,
        showProgress: false,
        onSuccess: () => purgeForm.hide(),
        onError: toastFirstValidationError,
      });
    },
  },
});

function setPurgeDialogOpen(open: boolean): void {
  if (!purgeForm.processing) purgeForm.setOpen(open);
}
</script>

<template>
  <Head title="Trash"/>

  <Page class="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
    <PageSection class="min-h-0 flex-1">
      <PageSectionHeading class="shrink-0 px-4">
        <PageSectionHeadingTitle>Trash</PageSectionHeadingTitle>
        <PageSectionHeadingActions>
          <Button as-child variant="ghost">
            <Link :href="libraryIndex().url">
              <ArrowLeft/>
              Back to Library
            </Link>
          </Button>
        </PageSectionHeadingActions>
      </PageSectionHeading>

      <PageSectionContent class="flex-1 overflow-hidden" content-class="px-4">
        <Table v-if="items.length">
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Trashed</TableHead>
              <TableHead class="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="item in items" :key="item.uid">
              <TableCell>
                <div class="flex items-center gap-2">
                  <Folder v-if="item.folder" class="size-4 shrink-0"/>
                  <File v-else class="size-4 shrink-0"/>
                  <span class="break-all whitespace-normal">{{ item.name }}</span>
                </div>
              </TableCell>
              <TableCell>{{ item.deletedAt }}</TableCell>
              <TableCell>
                <div class="flex justify-end gap-2">
                  <Button type="button" size="sm" variant="secondary" :disabled="restoreForm.processing || purgeForm.processing" @click="restoreForm.handleSubmit(item.uid)">
                    <RotateCcw/>
                    Restore
                  </Button>
                  <Button type="button" size="sm" variant="ghost" :disabled="restoreForm.processing || purgeForm.processing" @click="purgeForm.show({uid: item.uid, name: item.name})">
                    <Trash2/>
                    Delete permanently
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>

        <Empty v-else class="min-h-full">
          <EmptyHeader>
            <EmptyMedia variant="icon"><Trash2/></EmptyMedia>
            <EmptyTitle>Trash is empty</EmptyTitle>
          </EmptyHeader>
        </Empty>
      </PageSectionContent>
    </PageSection>
  </Page>

  <AlertDialog :open="purgeForm.isOpen" :dismissible="!purgeForm.processing" :processing="purgeForm.processing" @update:open="setPurgeDialogOpen">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Delete permanently?</AlertDialogTitle>
        <AlertDialogDescription class="break-all">“{{ purgeForm.name }}” will be permanently deleted. This action cannot be undone.</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel type="button" variant="outline" :disabled="purgeForm.processing">Cancel</AlertDialogCancel>
        <AlertDialogAction as-child variant="destructive" @click.prevent="purgeForm.handleSubmit()">
          <Button type="button" variant="destructive" :loading="purgeForm.processing">
            Delete permanently
          </Button>
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
