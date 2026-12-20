<script setup lang="ts">
import { usePage } from "@inertiajs/vue3";
import { Camera, Trash2 } from "@lucide/vue";
import { useFileDialog, useObjectUrl } from "@vueuse/core";
import { computed, reactive, shallowRef, useTemplateRef } from "vue";
import { toastFirstValidationError, useInertiaHelperForm } from "@/lib/inertia-helper";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/primitives/avatar";
import { Button } from "@/components/primitives/button";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/primitives/dialog";
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/primitives/field";
import { Form } from "@/components/primitives/form";
import { Input } from "@/components/primitives/input";
import { RadioGroup, RadioGroupItem } from "@/components/primitives/radio-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/primitives/tooltip";
import { update } from "@/actions/App/Http/Controllers/SpaceController";
import AlertDialogDeleteSpace from "@/pages/Spaces/partials/AlertDialogDeleteSpace.vue";
import FileTypeColumns from "@/pages/Spaces/partials/FileTypeColumns.vue";
import type { Space, SpaceImageField } from "@/types/space";

defineOptions({
    inheritAttrs: false,
});

defineExpose({
    show(space: Space): void {
        settings.current = space;

        editSpaceDialog.show({
            name: space.name,
            description: space.description ?? "",
            type: space.type,
            allowedExtensions: [...space.allowedExtensions],
            profileImage: null,
            bannerImage: null,
            removeProfileImage: false,
            removeBannerImage: false,
        });
    },
});

// region --- Space settings -------------------------------------------------------------------------------------------
const settings = reactive({
    page: usePage(),
    current: shallowRef<Space>(),

    confirmDelete(): void {
        if (!settings.current) return;

        const { uid, name } = settings.current;

        alertDialogDeleteSpace.value?.show({
            uid: uid,
            name: name,
        });
    },
});

const alertDialogDeleteSpace = useTemplateRef<InstanceType<typeof AlertDialogDeleteSpace>>("alertDialogDeleteSpace");
const editSpaceDialog = useInertiaHelperForm({
    config: {
        openable: true,
        minimumLoading: false,
    },
    form: {
        _method: "patch",
        name: "",
        description: "",
        type: "",
        allowedExtensions: [] as string[],
        profileImage: null as File | null,
        bannerImage: null as File | null,
        removeProfileImage: false,
        removeBannerImage: false,

        handleSubmit(): void {
            if (this.processing || !settings.current) {
                return;
            }

            this.name = this.name.trim();
            this.description = this.description.trim();

            this.post(update.url(settings.current.uid), {
                invalidateCacheTags: ["space"],
                preserveScroll: true,
                preserveState: true,

                onSuccess: function () { editSpaceDialog.hide(); },

                onError: function (errors) { toastFirstValidationError(errors); },
            });
        },
    },
});
// endregion

// region --- Profile and banner images --------------------------------------------------------------------------------
const imagePicker = reactive({
    dialog: useFileDialog({
        multiple: false,
    }),

    field: "profileImage" as SpaceImageField,
    profilePreview: useObjectUrl(function () { return (editSpaceDialog.profileImage); }),
    bannerPreview: useObjectUrl(function () { return (editSpaceDialog.bannerImage); }),

    choose(field: SpaceImageField): void {
        if (editSpaceDialog.processing) return;

        imagePicker.field = field;
        const accept = settings.page.props.config.supportedFileFormats.image
            .map(function (extension) { return (`.${extension}`); })
            .join(",");

        imagePicker.dialog.open({
            accept: accept,
        });
    },

    set(field: SpaceImageField, file: File | null): void {
        editSpaceDialog[field] = file;

        if (field === "profileImage") {
            editSpaceDialog.removeProfileImage = !file && !!settings.current?.profileImageUrl;
        } else {
            editSpaceDialog.removeBannerImage = !file && !!settings.current?.bannerImageUrl;
        }

        editSpaceDialog.clearErrors(field);
    },
});

const images = computed(() => [
    {
        field: "profileImage",
        label: "profile image",
        url: editSpaceDialog.removeProfileImage ? null : imagePicker.profilePreview ?? settings.current?.profileImageUrl,
    },
    {
        field: "bannerImage",
        label: "banner image",
        url: editSpaceDialog.removeBannerImage ? null : imagePicker.bannerPreview ?? settings.current?.bannerImageUrl,
    },
] as const);

imagePicker.dialog.onChange(function (files) {
    if (!files?.[0]) return;

    imagePicker.set(imagePicker.field, files[0]);
    imagePicker.dialog.reset();
});

// endregion

// region --- Space types and formats ----------------------------------------------------------------------------------
const types = computed(() => settings.page.props.config.spaceTypes);
const singleFamily = computed(() => types.value[editSpaceDialog.type]?.singleFamily);
const formats = computed(() => new Set(editSpaceDialog.allowedExtensions.map(function (extension) { return (`extension:${extension}`); })));
const fileTypes = reactive({
    select(keys: Set<string>): void {
        editSpaceDialog.allowedExtensions = Array.from(keys, function (key) { return (key.replace(/^extension:/u, "")); });

        editSpaceDialog.clearErrors("allowedExtensions");
    },
});
// endregion

</script>

<template>
    <AlertDialogDeleteSpace ref="alertDialogDeleteSpace" key="alert-dialog-delete-space" />

    <!-- Edit Space Dialog -->
    <Dialog
        :open="editSpaceDialog.isOpen"
        :dismissible="!editSpaceDialog.processing"
        :processing="editSpaceDialog.processing"
        @update:open="editSpaceDialog.setOpen">
        <DialogContent class="sm:max-w-3xl" v-bind="$attrs">
            <DialogHeader>
                <DialogTitle>Space Settings</DialogTitle>
            </DialogHeader>

            <Form id="edit-space-dialog-form" class="min-w-0" @submit.prevent="editSpaceDialog.handleSubmit()">
                <FieldGroup class="min-w-0">

                    <!-- Space Images -->
                    <Field orientation="vertical" :data-invalid="Boolean(editSpaceDialog.errors.profileImage || editSpaceDialog.errors.bannerImage)">
                        <FieldContent>
                            <div class="flex items-center gap-4">
                                <div
                                    v-for="image in images"
                                    :key="`${image.field}-${image.url}`"
                                    class="relative h-24 cursor-pointer"
                                    :class="image.field === 'profileImage' ? 'w-24 shrink-0' : 'min-w-0 flex-1'"
                                    @click.stop="imagePicker.choose(image.field)">

                                    <!-- Space image -->
                                    <Avatar class="size-full rounded-lg">
                                        <AvatarImage v-if="image.url" :src="image.url" alt="" />
                                        <AvatarFallback :class="{ 'etched-surface': image.field === 'bannerImage' }">
                                        </AvatarFallback>
                                    </Avatar>

                                    <span class="absolute right-2 bottom-2 flex gap-1">

                                        <!-- Remove Image -->
                                        <Button v-if="image.url" type="button" variant="secondary" size="icon-sm" :disabled="editSpaceDialog.processing" :aria-label="`Remove ${image.label}`" @click.stop="imagePicker.set(image.field, null)">
                                            <Trash2 aria-hidden="true" />
                                            <span class="sr-only">Remove Image</span>
                                        </Button>

                                        <!-- Choose Image -->
                                        <Button type="button" variant="secondary" size="icon-sm" :disabled="editSpaceDialog.processing" :aria-label="`Choose ${image.label}`">
                                            <Camera aria-hidden="true" />
                                            <span class="sr-only">Choose Image</span>
                                        </Button>
                                    </span>
                                </div>
                            </div>

                            <FieldError v-if="editSpaceDialog.errors.profileImage || editSpaceDialog.errors.bannerImage" :errors="[editSpaceDialog.errors.profileImage, editSpaceDialog.errors.bannerImage]" />
                        </FieldContent>
                    </Field>

                    <!-- Name -->
                    <Field orientation="vertical" :data-invalid="Boolean(editSpaceDialog.errors.name)">
                        <FieldLabel for="edit-space-dialog-form-name">Name</FieldLabel>
                        <FieldContent>
                            <Input
                                id="edit-space-dialog-form-name"
                                type="text"
                                v-model="editSpaceDialog.name"
                                required
                                maxlength="255"
                                :disabled="editSpaceDialog.processing" />

                            <FieldError v-if="editSpaceDialog.errors.name" :errors="[editSpaceDialog.errors.name]" />
                        </FieldContent>
                    </Field>

                    <!-- Description -->
                    <Field orientation="vertical" :data-invalid="Boolean(editSpaceDialog.errors.description)">
                        <FieldLabel for="edit-space-dialog-form-description">Description</FieldLabel>
                        <FieldContent>
                            <Input
                                id="edit-space-dialog-form-description"
                                type="text"
                                v-model="editSpaceDialog.description"
                                :disabled="editSpaceDialog.processing" />

                            <FieldError v-if="editSpaceDialog.errors.description" :errors="[editSpaceDialog.errors.description]" />
                        </FieldContent>
                    </Field>

                    <!-- Space Type -->
                    <FieldSet class="min-w-0" :disabled="editSpaceDialog.processing">
                        <FieldLegend>Space Type</FieldLegend>

                        <FieldGroup class="min-w-0">

                            <!-- Space Type Selection -->
                            <Field orientation="vertical" :data-invalid="Boolean(editSpaceDialog.errors.type)">

                                <!-- Space types -->
                                <RadioGroup orientation="horizontal" class="flex flex-wrap gap-6" v-model="editSpaceDialog.type" aria-label="Space type">

                                    <!-- Space Type Description -->
                                    <Tooltip v-for="(option, value) in types" :key="value">
                                        <TooltipTrigger as-child>

                                            <!-- Space Type Option -->
                                            <Field orientation="horizontal" class="w-fit flex-none" :data-invalid="Boolean(editSpaceDialog.errors.type)">
                                                <RadioGroupItem :id="`space-type-${value}`" :value="value" />
                                                <FieldContent>
                                                    <FieldLabel :for="`space-type-${value}`" class="cursor-pointer">{{ option.label }}</FieldLabel>
                                                </FieldContent>
                                            </Field>
                                        </TooltipTrigger>

                                        <TooltipContent class="max-w-xs">{{ option.description }}</TooltipContent>
                                    </Tooltip>
                                </RadioGroup>

                                <FieldContent v-if="editSpaceDialog.errors.type">
                                    <FieldError :errors="[editSpaceDialog.errors.type]" />
                                </FieldContent>
                            </Field>

                            <!-- Allowed File Formats -->
                            <Field v-if="singleFamily" orientation="vertical" class="min-w-0" :data-invalid="Boolean(editSpaceDialog.errors.allowedExtensions)">
                                <FieldContent class="min-w-0">
                                    <div class="flex divide-x divide-border overflow-x-auto rounded-lg border border-border">
                                        <FileTypeColumns
                                            ref="fileTypeColumns"
                                            key="file-type-columns"
                                            single-family
                                            :selected="formats"
                                            @change="fileTypes.select" />
                                    </div>

                                    <FieldError v-if="editSpaceDialog.errors.allowedExtensions" :errors="[editSpaceDialog.errors.allowedExtensions]" />
                                </FieldContent>
                            </Field>
                        </FieldGroup>
                    </FieldSet>
                </FieldGroup>
            </Form>

            <DialogFooter class="flex-row">

                <!-- Delete -->
                <Button type="button" variant="destructive" size="default" class="mr-auto" :disabled="editSpaceDialog.processing" @click.stop="settings.confirmDelete">
                    <Trash2 />
                    <span>Delete</span>
                </Button>

                <!-- Cancel -->
                <DialogClose as-child>
                    <Button type="button" variant="secondary" size="default" :disabled="editSpaceDialog.processing">
                        <span>Cancel</span>
                    </Button>
                </DialogClose>

                <!-- Save -->
                <Button type="submit" form="edit-space-dialog-form" variant="primary" size="default" :loading="editSpaceDialog.processing" :disabled="editSpaceDialog.processing || !editSpaceDialog.name.trim() || (singleFamily && !formats.size)">
                    <span>Save</span>
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>

<style></style>
