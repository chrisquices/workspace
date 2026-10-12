<script setup lang="ts">
import { Form, Head, Link } from '@inertiajs/vue3';
import { ArrowRight, Eye, EyeOff, ShieldCheck, UserPlus } from '@lucide/vue';
import { ref } from 'vue';
import { Button } from 'workspace-packages/ui/button';
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel } from 'workspace-packages/ui/field';
import { Input } from 'workspace-packages/ui/input';
import { login } from '@/routes';
import { store } from '@/routes/register';

const props = defineProps<{
    passwordRules?: string;
}>();

const passwordIsVisible = ref(false);
const passwordConfirmationIsVisible = ref(false);

function togglePasswordVisibility(): void {
    passwordIsVisible.value = !passwordIsVisible.value;
}

function togglePasswordConfirmationVisibility(): void {
    passwordConfirmationIsVisible.value = !passwordConfirmationIsVisible.value;
}
</script>

<template>
    <section
        class="relative flex min-h-0 flex-1 flex-col items-center justify-center px-5 py-10 sm:px-8 lg:px-12">
        <Head />
        <div class="w-full max-w-[24rem] -translate-y-4">

            <!-- Form Heading -->
            <header class="mb-8">
                <div
                    class="mb-5 grid size-11 place-items-center rounded-xl border border-border bg-surface text-primary shadow-raised">
                    <UserPlus class="size-5" />
                </div>
                <h1 class="text-3xl font-semibold tracking-[-0.03em]">
                    Create your account
                </h1>
                <p class="mt-2 text-sm leading-6 text-foreground-muted">
                    Create your Esbelle account to get started.
                </p>
            </header>

            <!-- Register Form -->
            <Form
                v-bind="store.form()"
                v-slot="{ errors, processing }"
                class="space-y-6"
                :reset-on-success="['password', 'password_confirmation']">
                <FieldGroup class="gap-5">

                    <!-- Name -->
                    <Field
                        orientation="vertical"
                        :data-invalid="Boolean(errors.name)">
                        <FieldLabel for="name">Name</FieldLabel>
                        <FieldContent>

                            <!-- Name input -->
                            <Input
                                id="name"
                                name="name"
                                type="text"
                                placeholder="Full name"
                                required
                                autofocus
                                autocomplete="name"
                                class="h-11 bg-surface/60 px-3.5" />
                            <FieldError
                                v-if="errors.name"
                                id="name-error"
                                :errors="[errors.name]" />
                        </FieldContent>
                    </Field>

                    <!-- Email address -->
                    <Field
                        orientation="vertical"
                        :data-invalid="Boolean(errors.email)">
                        <FieldLabel for="email">Email address</FieldLabel>
                        <FieldContent>

                            <!-- Email address input -->
                            <Input
                                id="email"
                                name="email"
                                type="email"
                                placeholder="you@example.com"
                                required
                                autocomplete="email"
                                class="h-11 bg-surface/60 px-3.5" />
                            <FieldError
                                v-if="errors.email"
                                id="email-error"
                                :errors="[errors.email]" />
                        </FieldContent>
                    </Field>

                    <!-- Password -->
                    <Field
                        orientation="vertical"
                        :data-invalid="Boolean(errors.password)">
                        <FieldLabel for="password">Password</FieldLabel>
                        <FieldContent>
                            <div class="relative">

                                <!-- Password input -->
                                <Input
                                    id="password"
                                    name="password"
                                    :type="passwordIsVisible ? 'text' : 'password'"
                                    placeholder="Create a password"
                                    required
                                    autocomplete="new-password"
                                    :passwordrules="props.passwordRules"
                                    class="h-11 bg-surface/60 px-3.5 pr-11" />

                                <!-- Toggle password visibility -->
                                <Button type="button" variant="ghost" size="icon-sm" class="absolute top-1/2 right-1.5 -translate-y-1/2 text-foreground-muted" @click="togglePasswordVisibility">
                                    <EyeOff
                                        v-if="passwordIsVisible"
                                        class="size-4" />
                                    <Eye v-else class="size-4" />
                                </Button>
                            </div>
                            <FieldDescription v-if="props.passwordRules">Use a strong, unique password.</FieldDescription>
                            <FieldError
                                v-if="errors.password"
                                id="password-error"
                                :errors="[errors.password]" />
                        </FieldContent>
                    </Field>

                    <!-- Confirm password -->
                    <Field
                        orientation="vertical"
                        :data-invalid="Boolean(errors.password_confirmation)">
                        <FieldLabel for="password_confirmation">Confirm password</FieldLabel>
                        <FieldContent>
                            <div class="relative">

                                <!-- Password confirmation input -->
                                <Input
                                    id="password_confirmation"
                                    name="password_confirmation"
                                    :type="
                                        passwordConfirmationIsVisible
                                            ? 'text'
                                            : 'password'
                                    "
                                    placeholder="Repeat your password"
                                    required
                                    autocomplete="new-password"
                                    :passwordrules="props.passwordRules"
                                    class="h-11 bg-surface/60 px-3.5 pr-11" />

                                <!-- Toggle password confirmation visibility -->
                                <Button type="button" variant="ghost" size="icon-sm" class="absolute top-1/2 right-1.5 -translate-y-1/2 text-foreground-muted" @click="togglePasswordConfirmationVisibility">
                                    <EyeOff
                                        v-if="passwordConfirmationIsVisible"
                                        class="size-4" />
                                    <Eye v-else class="size-4" />
                                </Button>
                            </div>
                            <FieldError
                                v-if="errors.password_confirmation"
                                id="password_confirmation-error"
                                :errors="[errors.password_confirmation]" />
                        </FieldContent>
                    </Field>
                </FieldGroup>

                <!-- Submit Button -->
                <Button type="submit" variant="primary" data-test="register-user-button" size="lg" class="group w-full" :disabled="processing">
                    <span>
                        {{
                            processing
                                ? 'Creating account…'
                                : 'Create account'
                        }}
                    </span>
                    <ArrowRight
                        class="transition-transform group-hover:translate-x-0.5" />
                </Button>

                <!-- Security Note -->
                <p class="flex items-center justify-center gap-2 text-center text-xs leading-5 text-foreground-subtle">
                    <ShieldCheck class="size-3.5 shrink-0" />
                    Your account is protected with secure authentication.
                </p>
            </Form>

            <!-- Sign-In Link -->
            <p class="mt-8 text-center text-sm text-foreground-muted">
                Already have an account?
                <Link :href="login()" class="ml-1 rounded-sm font-medium text-primary underline-offset-4 transition-colors hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
                    Sign in
                </Link>
            </p>
        </div>
    </section>
</template>
