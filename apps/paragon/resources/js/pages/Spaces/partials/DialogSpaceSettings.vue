<script setup lang="ts">
import { usePage } from "@inertiajs/vue3";
import { Camera, Trash2 } from "@lucide/vue";
import { useFileDialog, useObjectUrl } from "@vueuse/core";
import { computed, shallowRef, useTemplateRef } from "vue";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { Avatar, AvatarFallback, AvatarImage } from "workspace-packages/ui/avatar";
import { Button } from "workspace-packages/ui/button";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "workspace-packages/ui/field";
import { Form } from "workspace-packages/ui/form";
import { Input } from "workspace-packages/ui/input";
import { RadioGroup, RadioGroupItem } from "workspace-packages/ui/radio-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import { update } from "@/actions/App/Http/Controllers/SpaceController";
import AlertDialogDeleteSpace from "@/pages/Spaces/partials/AlertDialogDeleteSpace.vue";
import FileTypeColumns from "@/pages/Spaces/partials/FileTypeColumns.vue";
import type { Space } from "@/types/space";

defineOptions({ inheritAttrs: false });

defineExpose({ show });

// region --- Space settings ------------------------------------------------------------------------------------------
const page = usePage();
const current = shallowRef<Space>();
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
            if (this.processing || !current.value) return;

            this.name = this.name.trim();
            this.description = this.description.trim();
            this.post(update.url(current.value.uid), {
                invalidateCacheTags: ["space"],
                preserveScroll: true,
                preserveState: true,
                onSuccess: function () { editSpaceDialog.hide(); },
                onError: toastFirstValidationError,
            });
        },
    },
});

function show(space: Space): void {
    current.value = space;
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
}

function confirmDelete(): void {
    if (!current.value) return;

    const { uid, name } = current.value;
    alertDialogDeleteSpace.value?.show({ uid, name });
}
// endregion

// region --- Profile and banner images -------------------------------------------------------------------------------
const imagePicker = useFileDialog({ multiple: false });
type ImageField = "profileImage" | "bannerImage";
let imageField: ImageField;
const profilePreview = useObjectUrl(() => editSpaceDialog.profileImage);
const bannerPreview = useObjectUrl(() => editSpaceDialog.bannerImage);
const images = computed(() => [
    {
        field: "profileImage",
        label: "profile image",
        url: editSpaceDialog.removeProfileImage ? null : profilePreview.value ?? current.value?.profileImageUrl,
    },
    {
        field: "bannerImage",
        label: "banner image",
        url: editSpaceDialog.removeBannerImage ? null : bannerPreview.value ?? current.value?.bannerImageUrl,
    },
] as const);

function chooseImage(field: ImageField): void {
    if (editSpaceDialog.processing) return;

    imageField = field;
    const accept = page.props.config.supportedFileFormats.image.map(extension => `.${extension}`).join(",");
    imagePicker.open({ accept });
}

function setImage(field: ImageField, file: File | null): void {
    editSpaceDialog[field] = file;
    if (field === "profileImage") {
        editSpaceDialog.removeProfileImage = !file && !!current.value?.profileImageUrl;
    } else {
        editSpaceDialog.removeBannerImage = !file && !!current.value?.bannerImageUrl;
    }
    editSpaceDialog.clearErrors(field);
}

imagePicker.onChange(files => {
    if (!files?.[0]) return;

    setImage(imageField, files[0]);
    imagePicker.reset();
});
// endregion

// region --- Space types and formats ---------------------------------------------------------------------------------
const types = computed(() => page.props.config.spaceTypes);
const singleFamily = computed(() => types.value[editSpaceDialog.type]?.singleFamily);
const formats = computed(() => new Set(editSpaceDialog.allowedExtensions.map(extension => `extension:${extension}`)));

function selectFormats(keys: Set<string>): void {
    editSpaceDialog.allowedExtensions = Array.from(keys, key => key.replace(/^extension:/u, ""));
    editSpaceDialog.clearErrors("allowedExtensions");
}
// endregion
</script>

<template>
    <!-- Space Settings -->
    <Dialog
        :open="editSpaceDialog.isOpen"
        :dismissible="!editSpaceDialog.processing"
        :processing="editSpaceDialog.processing"
        @update:open="editSpaceDialog.setOpen">
        <DialogContent v-bind="$attrs" class="sm:max-w-3xl">
            <DialogHeader>
                <DialogTitle>Space Settings</DialogTitle>
            </DialogHeader>

            <Form id="space-settings" class="min-w-0" @submit.prevent="editSpaceDialog.handleSubmit()">
                <FieldGroup class="min-w-0">
                    <div class="flex items-center gap-4">
                        <Avatar
                            v-for="image in images"
                            :key="`${image.field}-${image.url}`"
                            class="h-24 cursor-pointer rounded-lg"
                            :class="image.field === 'profileImage' ? 'w-24 shrink-0' : 'min-w-0 flex-1'"
                            @click="chooseImage(image.field)">
                            <AvatarImage v-if="image.url" :src="image.url" alt="" />
                            <AvatarFallback :class="{ 'etched-surface': image.field === 'bannerImage' }" />
                            <span class="absolute right-2 bottom-2 flex gap-1">
                                <Button
                                    v-if="image.url"
                                    type="button"
                                    variant="secondary"
                                    size="icon-sm"
                                    :disabled="editSpaceDialog.processing"
                                    :aria-label="`Remove ${image.label}`"
                                    @click.stop="setImage(image.field, null)">
                                    <Trash2 aria-hidden="true" />
                                </Button>
                                <Button
                                    type="button"
                                    variant="secondary"
                                    size="icon-sm"
                                    :disabled="editSpaceDialog.processing"
                                    :aria-label="`Choose ${image.label}`">
                                    <Camera aria-hidden="true" />
                                </Button>
                            </span>
                        </Avatar>
                    </div>
                    <FieldError
                        v-if="editSpaceDialog.errors.profileImage || editSpaceDialog.errors.bannerImage"
                        :errors="[editSpaceDialog.errors.profileImage, editSpaceDialog.errors.bannerImage]" />

                    <!-- Name -->
                    <Field orientation="vertical">
                        <FieldLabel for="space-settings-name">Name</FieldLabel>
                        <FieldContent>
                            <Input id="space-settings-name" v-model="editSpaceDialog.name" type="text" required maxlength="255" :disabled="editSpaceDialog.processing" />
                            <FieldError v-if="editSpaceDialog.errors.name" :errors="[editSpaceDialog.errors.name]" />
                        </FieldContent>
                    </Field>

                    <!-- Description -->
                    <Field orientation="vertical">
                        <FieldLabel for="space-settings-description">Description</FieldLabel>
                        <FieldContent>
                            <Input id="space-settings-description" v-model="editSpaceDialog.description" type="text" :disabled="editSpaceDialog.processing" />
                            <FieldError v-if="editSpaceDialog.errors.description" :errors="[editSpaceDialog.errors.description]" />
                        </FieldContent>
                    </Field>

                    <FieldSet class="min-w-0" :disabled="editSpaceDialog.processing">
                        <FieldLegend>Space type</FieldLegend>
                        <RadioGroup v-model="editSpaceDialog.type" orientation="horizontal" class="flex flex-wrap gap-6" aria-label="Space type">
                            <Tooltip v-for="(option, value) in types" :key="value">
                                <TooltipTrigger as-child>
                                    <FieldLabel :for="`space-type-${value}`" class="cursor-pointer">
                                        <RadioGroupItem :id="`space-type-${value}`" :value="value" />
                                        <span>{{ option.label }}</span>
                                    </FieldLabel>
                                </TooltipTrigger>
                                <TooltipContent class="max-w-xs">{{ option.description }}</TooltipContent>
                            </Tooltip>
                        </RadioGroup>
                        <FieldError v-if="editSpaceDialog.errors.type" :errors="[editSpaceDialog.errors.type]" />

                        <template v-if="singleFamily">
                            <div class="flex divide-x divide-border overflow-x-auto rounded-lg border border-border">
                                <FileTypeColumns
                                    ref="fileTypeColumns"
                                    key="file-type-columns"
                                    single-family
                                    :selected="formats"
                                    @change="selectFormats" />
                            </div>
                            <FieldError v-if="editSpaceDialog.errors.allowedExtensions" :errors="[editSpaceDialog.errors.allowedExtensions]" />
                        </template>
                    </FieldSet>
                </FieldGroup>
            </Form>

            <DialogFooter class="flex-row">
                <!-- Delete -->
                <Button type="button" variant="destructive" class="mr-auto" :disabled="editSpaceDialog.processing" @click="confirmDelete">
                    <Trash2 />
                    <span>Delete</span>
                </Button>

                <DialogClose as-child>
                    <Button type="button" variant="secondary" :disabled="editSpaceDialog.processing">
                        <span>Cancel</span>
                    </Button>
                </DialogClose>
                <Button
                    type="submit"
                    form="space-settings"
                    variant="primary"
                    :loading="editSpaceDialog.processing"
                    :disabled="editSpaceDialog.processing || !editSpaceDialog.name.trim() || (singleFamily && !formats.size)">
                    <span>Save</span>
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>

    <AlertDialogDeleteSpace ref="alertDialogDeleteSpace" key="alert-dialog-delete-space" />
</template>
