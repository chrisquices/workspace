<script setup lang="ts">
import { Form, Head } from '@inertiajs/vue3';
import { ArrowRight, Eye, EyeOff, KeyRound, ShieldCheck } from '@lucide/vue';
import { ref } from 'vue';
import { Button } from 'escore-packages/ui/button';
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel } from 'escore-packages/ui/field';
import { Input } from 'escore-packages/ui/input';
import { update } from '@/routes/password';

const props = defineProps<{
    email: string;
    token: string;
    passwordRules: string;
}>();

// region --- Component Logic --------------------------------------------------------------------------------------------------------------
const passwordIsVisible = ref(false);
const confirmationIsVisible = ref(false);
// endregion
</script>

<template>
    <Head title="Reset password" />

    <section class="relative flex min-h-0 flex-1 flex-col items-center justify-center px-5 py-10 sm:px-8 lg:px-12">
        <div class="w-full max-w-[24rem] -translate-y-4">
            <header class="mb-8">
                <div class="mb-5 grid size-11 place-items-center rounded-xl border border-border bg-surface text-primary shadow-raised">
                    <KeyRound class="size-5" />
                </div>
                <h1 class="text-3xl font-semibold tracking-[-0.03em]">Choose a new password</h1>
                <p class="mt-2 text-sm leading-6 text-foreground-muted">Create a new password for your Stelladend account.</p>
            </header>

            <Form
                v-bind="update.form()"
                v-slot="{ errors, processing }"
                class="space-y-6"
                reset-on-success
            >
                <input
                    type="hidden"
                    name="props.token"
                    :value="props.token"
                />

                <FieldGroup class="gap-5">

                    <!-- Email address -->
                    <Field :data-invalid="Boolean(errors.email)">
                        <FieldLabel for="props.email">Email address</FieldLabel>
                        <FieldContent>
<Input
                            id="props.email"
                            name="props.email"
                            type="props.email"
                            autocomplete="props.email"
                            :default-value="props.email"
                            class="h-11 bg-surface/60 px-3.5"
                            :aria-invalid="Boolean(errors.email)"
                            autofocus
                            required
                        />
                        </FieldContent>
                        <FieldError
                            v-if="errors.email"
                            :errors="[errors.email]"
                        />
                    </Field>

                    <!-- New password -->
                    <Field :data-invalid="Boolean(errors.password)">
                        <FieldLabel for="password">New password</FieldLabel>
                        <div class="relative">
                            <FieldContent>
<Input
                                id="password"
                                name="password"
                                :type="passwordIsVisible ? 'text' : 'password'"
                                autocomplete="new-password"
                                placeholder="Enter a new password"
                                class="h-11 bg-surface/60 px-3.5 pr-11"
                                :aria-invalid="Boolean(errors.password)"
                                required
                            />
                            </FieldContent>

                            <!-- Toggle password visibility -->

                            <!-- Toggle password confirmation visibility -->

                            <!-- Toggle password confirmation visibility -->
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                class="absolute top-1/2 right-1.5 -translate-y-1/2 text-foreground-muted"
                                :aria-label="passwordIsVisible ? 'Hide password' : 'Show password'"
                                :aria-pressed="passwordIsVisible"
                                @click="passwordIsVisible = !passwordIsVisible"
                            >
                                <EyeOff
                                    v-if="passwordIsVisible"
                                    class="size-4"
                                />
                                <Eye
                                    v-else
                                    class="size-4"
                                />
                            </Button>
                        </div>
                        <FieldDescription>{{ props.passwordRules }}</FieldDescription>
                        <FieldError
                            v-if="errors.password"
                            :errors="[errors.password]"
                        />
                    </Field>

                    <!-- Confirm new password -->
                    <Field :data-invalid="Boolean(errors.password_confirmation)">
                        <FieldLabel for="password_confirmation">Confirm new password</FieldLabel>
                        <div class="relative">
                            <FieldContent>
<Input
                                id="password_confirmation"
                                name="password_confirmation"
                                :type="confirmationIsVisible ? 'text' : 'password'"
                                autocomplete="new-password"
                                placeholder="Repeat your new password"
                                class="h-11 bg-surface/60 px-3.5 pr-11"
                                :aria-invalid="Boolean(errors.password_confirmation)"
                                required
                            />
                            </FieldContent>

                            <!-- Toggle password confirmation visibility -->
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                class="absolute top-1/2 right-1.5 -translate-y-1/2 text-foreground-muted"
                                :aria-label="confirmationIsVisible ? 'Hide password confirmation' : 'Show password confirmation'"
                                :aria-pressed="confirmationIsVisible"
                                @click="confirmationIsVisible = !confirmationIsVisible"
                            >
                                <EyeOff
                                    v-if="confirmationIsVisible"
                                    class="size-4"
                                />
                                <Eye
                                    v-else
                                    class="size-4"
                                />
                            </Button>
                        </div>
                        <FieldError
                            v-if="errors.password_confirmation"
                            :errors="[errors.password_confirmation]"
                        />
                    </Field>
                </FieldGroup>

                <!-- Reset password -->
                <Button
                    type="submit"
                    size="lg"
                    class="group w-full"
                    :disabled="processing"
                 variant="primary">
                    <span>{{ processing ? 'Resetting…' : 'Reset password' }}</span>
                    <ArrowRight class="transition-transform group-hover:translate-x-0.5" />
                </Button>

                <p class="flex items-center justify-center gap-2 text-center text-xs leading-5 text-foreground-subtle">
                    <ShieldCheck class="size-3.5 shrink-0" />
                    Your new password is protected with secure authentication.
                </p>
            </Form>

            <p class="mt-12 text-center text-xs leading-5 text-foreground-subtle">After resetting your password, you can sign in with your new credentials.</p>
        </div>
    </section>
</template>
