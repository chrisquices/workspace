<script setup lang="ts">
import { Form, Head, Link } from '@inertiajs/vue3';
import { ArrowRight, Eye, EyeOff, ShieldCheck, Sparkles } from '@lucide/vue';
import { ref } from 'vue';
import { Button } from 'workspace-packages/ui/button';
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from 'workspace-packages/ui/field';
import { Input } from 'workspace-packages/ui/input';
import { home } from '@/routes';
import { store } from '@/routes/login';

const props = defineProps<{
    canResetPassword: boolean;
    status?: string;
}>();

const passwordIsVisible = ref(false);

function togglePasswordVisibility(): void {
    passwordIsVisible.value = !passwordIsVisible.value;
}
</script>

<template>
    <div
        class="relative flex min-h-0 w-full flex-1 overflow-hidden text-foreground">
        <Head />

        <!-- Authentication Panel -->
        <section
            class="relative flex min-h-0 flex-1 flex-col items-center justify-center px-5 pt-10 pb-24 sm:px-8 lg:px-12">
            <div class="w-full max-w-[24rem] -translate-y-4">

                <!-- Brand Link -->
                <header class="mb-12 flex justify-center">
                    <Link :href="home()" class="group flex w-fit items-center gap-3 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                        <span
                            class="grid size-10 place-items-center rounded-xl border border-primary/20 bg-primary/10 text-primary shadow-raised transition-colors group-hover:bg-primary/15">
                            <Sparkles class="size-5" />
                        </span>
                        <span
                            class="font-mono text-base font-semibold tracking-[0.18em] text-foreground">
                            PRAGMA
                        </span>
                    </Link>
                </header>

                <!-- Session Status -->
                <div
                    v-if="props.status"
                    class="mb-6 rounded-lg border border-success/25 bg-success/10 px-4 py-3 text-sm leading-6 text-success-foreground"
                    role="status">
                    {{ props.status }}
                </div>

                <!-- Login Form -->
                <Form
                    v-bind="store.form()"
                    v-slot="{ errors, processing }"
                    class="space-y-6"
                    :reset-on-success="['password']">
                    <FieldGroup class="gap-5">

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
                                    autofocus
                                    autocomplete="email" />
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
                                        :type="
                                            passwordIsVisible
                                                ? 'text'
                                                : 'password'
                                        "
                                        placeholder="Enter your password"
                                        required
                                        autocomplete="current-password"
                                        class="h-11 bg-surface/60 px-3.5 pr-11" />

                                    <!-- Toggle password visibility -->
                                    <Button type="button" variant="ghost" size="icon-sm" class="absolute top-1/2 right-1.5 -translate-y-1/2 text-foreground-muted" @click="togglePasswordVisibility">
                                        <EyeOff
                                            v-if="passwordIsVisible"
                                            class="size-4" />
                                        <Eye v-else class="size-4" />
                                    </Button>
                                </div>
                                <FieldError
                                    v-if="errors.password"
                                    id="password-error"
                                    :errors="[errors.password]" />
                            </FieldContent>
                        </Field>
                    </FieldGroup>

                    <!-- Submit Button -->
                    <Button type="submit" variant="primary" size="default" class="group w-full" :disabled="processing">
                        <span>
                            {{ processing ? 'Signing in…' : 'Sign in' }}
                        </span>
                        <ArrowRight
                            class="transition-transform group-hover:translate-x-0.5" />
                    </Button>
                </Form>
            </div>

            <!-- Security Note -->
            <p class="absolute inset-x-5 bottom-10 flex items-center justify-center gap-2 text-center text-xs leading-5 text-foreground-subtle">
                <ShieldCheck class="size-3.5 shrink-0" />
                Your session is protected with secure authentication.
            </p>
        </section>
    </div>
</template>
