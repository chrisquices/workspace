<script setup lang="ts">
import { Form, Head, Link } from '@inertiajs/vue3';
import { ArrowRight, Eye, EyeOff, ShieldCheck, UserPlus } from '@lucide/vue';
import { ref } from 'vue';
import { Button } from 'escore-packages/ui/button';
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel } from 'escore-packages/ui/field';
import { Input } from 'escore-packages/ui/input';
import { login } from '@/routes';
import { store } from '@/routes/register';

const props = defineProps<{
    passwordRules?: string;
}>();

// region --- Component Logic --------------------------------------------------------------------------------------------------------------
const passwordIsVisible = ref(false);
const passwordConfirmationIsVisible = ref(false);
// endregion
</script>

<template>

    <!-- Register Page -->
    <Head title="Create account" />

    <section class="relative flex min-h-0 flex-1 flex-col items-center justify-center px-5 py-10 sm:px-8 lg:px-12">
        <div class="w-full max-w-[24rem] -translate-y-4">

            <!-- Form Heading -->
            <header class="mb-8">
                <div class="mb-5 grid size-11 place-items-center rounded-xl border border-border bg-surface text-primary shadow-raised">
                    <UserPlus class="size-5" />
                </div>
                <h1 class="text-3xl font-semibold tracking-[-0.03em]">Create your account</h1>
                <p class="mt-2 text-sm leading-6 text-foreground-muted">Start tracking your portfolio and dividend income in one focused view.</p>
            </header>

            <!-- Register Form -->
            <Form
                v-bind="store.form()"
                v-slot="{ errors, processing }"
                class="space-y-6"
                reset-on-success
            >
                <FieldGroup class="gap-5">

                    <!-- Email address -->
                    <Field :data-invalid="Boolean(errors.email)">
                        <FieldLabel for="email">Email address</FieldLabel>
                        <FieldContent>
<Input
                            id="email"
                            name="email"
                            type="email"
                            autocomplete="email"
                            placeholder="you@example.com"
                            class="h-11 bg-surface/60 px-3.5"
                            :aria-invalid="Boolean(errors.email)"
                            required
                        />
                        </FieldContent>
                        <FieldError
                            v-if="errors.email"
                            :errors="[errors.email]"
                        />
                    </Field>

                    <!-- Password -->
                    <Field :data-invalid="Boolean(errors.password)">
                        <FieldLabel for="password">Password</FieldLabel>
                        <div class="relative">
                            <FieldContent>
<Input
                                id="password"
                                name="password"
                                :type="passwordIsVisible ? 'text' : 'password'"
                                autocomplete="new-password"
                                placeholder="Create a password"
                                class="h-11 bg-surface/60 px-3.5 pr-11"
                                :aria-invalid="Boolean(errors.password)"
                                required
                            />
                            </FieldContent>

                            <!-- Toggle password visibility -->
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
                        <FieldDescription v-if="props.passwordRules">
                            {{ props.passwordRules }}
                        </FieldDescription>
                        <FieldError
                            v-if="errors.password"
                            :errors="[errors.password]"
                        />
                    </Field>

                    <!-- Confirm password -->
                    <Field :data-invalid="Boolean(errors.password_confirmation)">
                        <FieldLabel for="password_confirmation">Confirm password</FieldLabel>
                        <div class="relative">
                            <FieldContent>
<Input
                                id="password_confirmation"
                                name="password_confirmation"
                                :type="passwordConfirmationIsVisible ? 'text' : 'password'"
                                autocomplete="new-password"
                                placeholder="Repeat your password"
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
                                :aria-label="passwordConfirmationIsVisible ? 'Hide password confirmation' : 'Show password confirmation'"
                                :aria-pressed="passwordConfirmationIsVisible"
                                @click="passwordConfirmationIsVisible = !passwordConfirmationIsVisible"
                            >
                                <EyeOff
                                    v-if="passwordConfirmationIsVisible"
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

                <!-- Submit Button -->
                <Button
                    type="submit"
                    size="lg"
                    class="group w-full"
                    :disabled="processing"
                 variant="primary">
                    <span>{{ processing ? 'Creating account…' : 'Create account' }}</span>
                    <ArrowRight class="transition-transform group-hover:translate-x-0.5" />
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
                <Link
                    :href="login()"
                    class="ml-1 rounded-sm font-medium text-primary underline-offset-4 transition-colors hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                    Sign in
                </Link>
            </p>
        </div>
    </section>
</template>
