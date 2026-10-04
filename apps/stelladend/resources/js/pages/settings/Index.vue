<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import { toastFirstValidationError, toastFlashMessages, useInertiaPlusForm } from 'escore-packages/inertia-plus';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogIcon,
  AlertDialogTitle
} from 'escore-packages/ui/alert-dialog';
import { Avatar, AvatarFallback, AvatarImage } from 'escore-packages/ui/avatar';
import { Button } from 'escore-packages/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from 'escore-packages/ui/card';
import { Field, FieldContent, FieldLabel } from 'escore-packages/ui/field';
import { Form } from 'escore-packages/ui/form';
import { Input } from 'escore-packages/ui/input';
import { Page, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingTitle } from 'escore-packages/ui/page';
import { Separator } from 'escore-packages/ui/separator';
import { Switch } from 'escore-packages/ui/switch';
import { ToggleGroup, ToggleGroupItem } from 'escore-packages/ui/toggle-group';
import { Alert, AlertDescription, AlertTitle } from 'escore-packages/ui/alert';
import * as SettingController from '@/actions/App/Http/Controllers/SettingController';
import type { NotificationPreferenceKey, SettingsPageProps, ThemeId, ThemeOption } from '@/types';

const props = defineProps<SettingsPageProps>();

// region --- Update Email -----------------------------------------------------------------------------------------------------------------
const updateEmailForm = useInertiaPlusForm({ openable: false, minimumLoading: true }, {
  email: props.user.email,

  handleSubmit() {
    if (this.processing) return;

    this.submit();
  },

  submit() {
    this.patch(SettingController.updateEmail().url, {
      preserveScroll: true,
      preserveState: true,
      onSuccess: toastFlashMessages
    });
  }
});

// endregion

// region --- Update Password --------------------------------------------------------------------------------------------------------------
const updatePasswordForm = useInertiaPlusForm({ openable: false, minimumLoading: true }, {
  currentPassword: '',
  password: '',
  password_confirmation: '',

  handleSubmit() {
    if (this.processing) return;

    this.submit();
  },

  submit() {
    this.patch(SettingController.updatePassword().url, {
      preserveScroll: true,
      preserveState: true,
      onSuccess: (response) => {
        toastFlashMessages(response);

        this.resetAndClearErrors();
      }
    });
  }
});

// endregion

// region --- Update Notification ----------------------------------------------------------------------------------------------------------
const updateNotificationsForm = useInertiaPlusForm({ openable: false, minimumLoading: true }, {
  isExDividendReminderNotificationEnabled: props.preferences.isExDividendReminderNotificationEnabled,
  isPaymentReminderNotificationEnabled: props.preferences.isPaymentReminderNotificationEnabled,
  isDividendRaiseNotificationEnabled: props.preferences.isDividendRaiseNotificationEnabled,

  handleSubmit(key: NotificationPreferenceKey, value: boolean) {
    if (this.processing) return;
    if (this[key] === value) return;

    this.transform((data) => ({
      ...data,
      [key]: value
    }));

    this.submit(key, value);
  },

  submit(key: NotificationPreferenceKey, value: boolean) {
    this.patch(SettingController.updateNotifications().url, {
      preserveScroll: true,
      preserveState: true,
      onSuccess: () => {
        this[key] = value;
      },
      onError: toastFirstValidationError
    });
  }
});

// endregion

// region --- Update Secondary Currency ----------------------------------------------------------------------------------------------------
const updateSecondaryCurrencyForm = useInertiaPlusForm({ openable: false, minimumLoading: true }, {
  secondaryCurrencyCode: props.preferences.secondaryCurrency?.code ?? null,

  handleSubmit(value: unknown) {
    if (this.processing) return;

    const secondaryCurrencyCode = typeof value === 'string' && value !== 'none' ? value : null;

    if (this.secondaryCurrencyCode === secondaryCurrencyCode) return;

    this.secondaryCurrencyCode = typeof value === 'string' && value !== 'none' ? value : null;

    this.submit();
  },

  submit() {
    this.patch(SettingController.updateSecondaryCurrency().url, {
      preserveScroll: true,
      preserveState: true,
      onError: toastFirstValidationError
    });
  }
});

// endregion

// region --- Update Theme -----------------------------------------------------------------------------------------------------------------
const themeOptions = [
  { id: 'harmonia', name: 'Harmonia' },
  { id: 'selene', name: 'Selene' },
  { id: 'theia', name: 'Theia' },
  { id: 'asteria', name: 'Asteria' },
  { id: 'harmonia-noir', name: 'Harmonia Noir' },
  { id: 'selene-noir', name: 'Selene Noir' },
  { id: 'theia-noir', name: 'Theia Noir' },
  { id: 'asteria-noir', name: 'Asteria Noir' }
] satisfies ThemeOption[];

const updateThemeForm = useInertiaPlusForm({ openable: false, minimumLoading: true }, {
  theme: props.preferences.theme,

  handleSubmit(theme: ThemeId) {
    if (this.processing) return;
    if (this.theme === theme) return;

    this.theme = theme;

    this.submit();
  },

  submit() {
    this.patch(SettingController.updateTheme().url, {
      preserveScroll: true,
      preserveState: true,
      onSuccess: () => {
        document.documentElement.setAttribute('data-theme', this.theme);
      },
      onError: toastFirstValidationError
    });
  }
});

// endregion

// region --- Delete Account ---------------------------------------------------------------------------------------------------------------
const deleteAccountDialogForm = useInertiaPlusForm({ openable: true, minimumLoading: true }, {
  confirmation: '',

  handleSubmit() {
    if (this.processing) return;

    this.submit();
  },

  submit() {
    this.delete(SettingController.deleteAccount().url, {
      preserveScroll: 'errors',
      preserveState: 'errors'
    });
  }
});

// endregion

</script>

<template>
  <Head title="Settings" />

  <Page>
    <div class="grid grid-cols-1 items-start gap-6 md:grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)]">

      <!-- Account Page -->
      <PageSection>
        <PageSectionHeading>
          <PageSectionHeadingTitle>Account</PageSectionHeadingTitle>
        </PageSectionHeading>

        <PageSectionContent class="flex flex-col gap-4">

          <!-- Email -->
          <Card>
            <CardHeader>
              <CardTitle>Email</CardTitle>
            </CardHeader>

            <CardContent>
              <Form @submit.prevent="updateEmailForm.handleSubmit()">

                <!-- Email -->
                <Field :data-invalid="Boolean(updateEmailForm.errors.email)">
                  <FieldLabel for="email" class="sr-only">Email</FieldLabel>

                  <FieldContent>
                    <Input
                      id="email"
                      v-model="updateEmailForm.email"
                      name="email"
                      type="email"
                      autocomplete="email"
                      required
                      :disabled="updateEmailForm.processing"
                      :error="updateEmailForm.errors.email"
                      :aria-invalid="Boolean(updateEmailForm.errors.email)"
                    />
                  </FieldContent>
                </Field>

                <div class="flex justify-end">

                  <!-- Save -->
                  <Button
                    type="submit"
                    variant="secondary"
                    aria-label="Save email"
                    :loading="updateEmailForm.processing"
                   size="default">
                    Save
                  </Button>
                </div>
              </Form>
            </CardContent>
          </Card>

          <!-- Password -->
          <Card>
            <CardHeader>
              <CardTitle>Password</CardTitle>
            </CardHeader>

            <CardContent>
              <Form @submit.prevent="updatePasswordForm.handleSubmit()" class="grid-cols-1 sm:grid-cols-2">

                <!-- Current Password -->
                <Field class="sm:col-span-2" :data-invalid="Boolean(updatePasswordForm.errors.currentPassword)">
                  <FieldLabel for="current-password">Current Password</FieldLabel>
                  <FieldContent>
                    <Input
                      id="current-password"
                      v-model="updatePasswordForm.currentPassword"
                      type="password"
                      autocomplete="current-password"
                      required
                      minlength="8"
                      maxlength="255"
                      :disabled="updatePasswordForm.processing"
                      :error="updatePasswordForm.errors.currentPassword"
                      :aria-invalid="Boolean(updatePasswordForm.errors.currentPassword)"
                    />
                  </FieldContent>
                </Field>

                <!-- New Password -->
                <Field :data-invalid="Boolean(updatePasswordForm.errors.password)">
                  <FieldLabel for="new-password">New Password</FieldLabel>
                  <FieldContent>
                    <Input
                      id="new-password"
                      v-model="updatePasswordForm.password"
                      type="password"
                      autocomplete="new-password"
                      required
                      minlength="8"
                      maxlength="255"
                      :disabled="updatePasswordForm.processing"
                      :error="updatePasswordForm.errors.password"
                      :aria-invalid="Boolean(updatePasswordForm.errors.password)"
                    />
                  </FieldContent>
                </Field>

                <!-- Confirm Password -->
                <Field :data-invalid="Boolean(updatePasswordForm.errors.password_confirmation)">
                  <FieldLabel for="confirm-password">Confirm Password</FieldLabel>
                  <FieldContent>
                    <Input
                      id="confirm-password"
                      v-model="updatePasswordForm.password_confirmation"
                      type="password"
                      autocomplete="new-password"
                      required
                      minlength="8"
                      maxlength="255"
                      :disabled="updatePasswordForm.processing"
                      :error="updatePasswordForm.errors.password_confirmation"
                      :aria-invalid="Boolean(updatePasswordForm.errors.password_confirmation)"
                    />
                  </FieldContent>
                </Field>

                <div class="flex justify-end sm:col-span-2">

                  <!-- Update Password -->
                  <Button
                    type="submit"
                    variant="secondary"
                    :loading="updatePasswordForm.processing"
                   size="default">
                    Update Password
                  </Button>
                </div>
              </Form>
            </CardContent>
          </Card>

          <!-- Notifications -->
          <Card>
            <CardHeader>
              <CardTitle>Notifications</CardTitle>
            </CardHeader>

            <CardContent>
              <Form class="divide-y divide-border-faint" @submit.prevent>

                <!-- Ex Dividend Reminders -->
                <Field
                  orientation="horizontal"
                  class="pb-6"
                  :data-invalid="Boolean(updateNotificationsForm.errors.isExDividendReminderNotificationEnabled)"
                >
                  <FieldLabel for="ex-dividend-reminders">Ex Dividend Reminders</FieldLabel>
                  <Switch
                    id="ex-dividend-reminders"
                    :model-value="updateNotificationsForm.isExDividendReminderNotificationEnabled"
                    :disabled="updateNotificationsForm.processing"
                    @update:model-value="updateNotificationsForm.handleSubmit('isExDividendReminderNotificationEnabled', $event)"
                  />
                </Field>

                <!-- Payment Reminders -->
                <Field
                  orientation="horizontal"
                  class="pb-6"
                  :data-invalid="Boolean(updateNotificationsForm.errors.isPaymentReminderNotificationEnabled)"
                >
                  <FieldLabel for="payment-reminders">Payment Reminders</FieldLabel>
                  <Switch
                    id="payment-reminders"
                    :model-value="updateNotificationsForm.isPaymentReminderNotificationEnabled"
                    :disabled="updateNotificationsForm.processing"
                    @update:model-value="updateNotificationsForm.handleSubmit('isPaymentReminderNotificationEnabled', $event)"
                  />
                </Field>

                <!-- Dividend Raises -->
                <Field
                  orientation="horizontal"
                  class="pb-6"
                  :data-invalid="Boolean(updateNotificationsForm.errors.isDividendRaiseNotificationEnabled)"
                >
                  <FieldLabel for="dividend-raises">Dividend Raises</FieldLabel>
                  <Switch
                    id="dividend-raises"
                    :model-value="updateNotificationsForm.isDividendRaiseNotificationEnabled"
                    :disabled="updateNotificationsForm.processing"
                    @update:model-value="updateNotificationsForm.handleSubmit('isDividendRaiseNotificationEnabled', $event)"
                  />
                </Field>
              </Form>
            </CardContent>
          </Card>

          <!-- Danger Zone -->
          <Card class="p-0">

            <!-- Danger Zone -->
            <Alert variant="destructive">
              <AlertTitle class="text-center">Danger Zone</AlertTitle>

              <AlertDescription class="text-center">
                <p class="mb-4">Delete your account and all data associated with it.</p>

                <!-- Delete Account -->
                <Button
                  type="button"
                  variant="destructive"
                  @click="deleteAccountDialogForm.show()"
                 size="default">
                  Delete Account
                </Button>
              </AlertDescription>
            </Alert>
          </Card>
        </PageSectionContent>
      </PageSection>

      <!-- Separator -->
      <Separator orientation="vertical" class="hidden self-stretch md:block" />

      <!-- Personalization Page -->
      <PageSection>
        <PageSectionHeading>
          <PageSectionHeadingTitle>Personalization</PageSectionHeadingTitle>
        </PageSectionHeading>

        <PageSectionContent>

          <!-- Secondary Currency -->
          <Card>
            <CardHeader>
              <CardTitle id="secondary-currency-label">Secondary Currency</CardTitle>
              <CardDescription>Shown under every dollar figure across the app. Primary currency is USD.</CardDescription>
            </CardHeader>

            <CardContent>
              <Form @submit.prevent>

                <!-- Secondary Currency -->
                <Field :data-invalid="Boolean(updateSecondaryCurrencyForm.errors.secondaryCurrencyCode)">
                  <FieldContent>
                    <ToggleGroup
                      :model-value="updateSecondaryCurrencyForm.secondaryCurrencyCode ?? 'none'"
                      aria-labelledby="secondary-currency-label"
                      type="single"
                      variant="default"
                      :spacing="2"
                      :disabled="updateSecondaryCurrencyForm.processing"
                      class="grid w-full grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
                      @update:model-value="updateSecondaryCurrencyForm.handleSubmit($event)"
                    >
                      <ToggleGroupItem :value="'none'" class="rounded-full">
                        <span class="text-xs font-semibold">None</span>
                      </ToggleGroupItem>

                      <ToggleGroupItem
                        v-for="currency in props.secondaryCurrencies"
                        :key="currency.code"
                        :value="currency.code"
                        class="rounded-full"
                      >
                        <Avatar v-if="currency.flagUrl" class="size-4" aria-hidden="true">
                          <AvatarImage :src="currency.flagUrl" alt="" />
                          <AvatarFallback>{{ currency.code.slice(0, 2) }}</AvatarFallback>
                        </Avatar>

                        <span class="text-xs font-semibold">{{ currency.code }}</span>
                      </ToggleGroupItem>
                    </ToggleGroup>
                  </FieldContent>
                </Field>
              </Form>
            </CardContent>
          </Card>

          <!-- Themes -->
          <Card>
            <CardHeader>
              <CardTitle id="theme-selection-label">Themes</CardTitle>
              <CardDescription>Choose the color theme used throughout the app.</CardDescription>
            </CardHeader>

            <CardContent>
              <div
                role="group"
                aria-labelledby="theme-selection-label"
                class="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4"
              >

                <!-- Theme Options -->
                <button
                  v-for="themeOption in themeOptions"
                  :key="themeOption.id"
                  type="button"
                  :aria-pressed="updateThemeForm.theme === themeOption.id"
                  :disabled="updateThemeForm.processing"
                  @click="updateThemeForm.handleSubmit(themeOption.id)"
                >
                  <Card
                    :data-theme="themeOption.id"
                    class="flex aspect-video cursor-pointer items-center justify-center px-4 transition"
                    :class="{
                        'pointer-events-none brightness-80': updateThemeForm.processing,
                        'ring-2 ring-ring': updateThemeForm.theme === themeOption.id
                    }"
                    :style="{
                        background: `linear-gradient(
                            135deg,
                            var(--bg-ambient-section-top-left),
                            var(--bg-ambient-section-top-right),
                            var(--bg-ambient-section-center),
                            var(--bg-ambient-section-bottom-right),
                            var(--bg-ambient-section-bottom-left)
                        )`
                    }"
                  >
                    <CardContent class="gap-0 p-0">
                      <div class="flex flex-col gap-3">
                        <p class="text-center text-xs font-semibold text-foreground">{{ themeOption.name }}</p>

                        <div class="grid grid-cols-4 gap-1">
                          <div class="aspect-square size-4 rounded-xs bg-surface" />
                          <div class="aspect-square size-4 rounded-xs bg-primary" />
                          <div class="aspect-square size-4 rounded-xs bg-secondary" />
                          <div class="aspect-square size-4 rounded-xs bg-accent" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </button>
              </div>
            </CardContent>
          </Card>
        </PageSectionContent>
      </PageSection>
    </div>
  </Page>

  <!-- Delete Account Dialog -->
  <AlertDialog :open="deleteAccountDialogForm.isOpen" @update:open="deleteAccountDialogForm.setOpen">
    <AlertDialogContent>

      <AlertDialogHeader>
        <AlertDialogIcon />
        <AlertDialogTitle>Delete account and all data?</AlertDialogTitle>
        <AlertDialogDescription>Enter <span class="text-primary">delete</span> to confirm</AlertDialogDescription>
      </AlertDialogHeader>

      <Form @submit.prevent="deleteAccountDialogForm.handleSubmit()">

        <!-- Delete account confirmation -->
        <Field :data-invalid="Boolean(deleteAccountDialogForm.errors.confirmation)">
          <FieldLabel for="delete-account-confirmation" class="sr-only">Delete account confirmation</FieldLabel>

          <FieldContent>
            <Input
              id="delete-account-confirmation"
              v-model="deleteAccountDialogForm.confirmation"
              type="text"
              placeholder="Enter confirmation text"
              autocomplete="off"
              :disabled="deleteAccountDialogForm.processing"
              :error="deleteAccountDialogForm.errors.confirmation"
              :aria-invalid="Boolean(deleteAccountDialogForm.errors.confirmation)"
            />
          </FieldContent>
        </Field>

        <AlertDialogFooter>
          <AlertDialogCancel type="button" :disabled="deleteAccountDialogForm.processing">
            Cancel
          </AlertDialogCancel>

          <AlertDialogAction
            type="submit"
            :disabled="deleteAccountDialogForm.confirmation !== 'delete'"
            :loading="deleteAccountDialogForm.processing"
          >
            Delete Account
          </AlertDialogAction>
        </AlertDialogFooter>
      </Form>
    </AlertDialogContent>
  </AlertDialog>
</template>
