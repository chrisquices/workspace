<script setup lang="ts">
import { Form, Head, Link } from '@inertiajs/vue3';
import { ArrowRight, KeyRound, ShieldCheck } from '@lucide/vue';
import { Button } from 'escore-packages/ui/button';
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from 'escore-packages/ui/field';
import { Input } from 'escore-packages/ui/input';
import { login } from '@/routes';
import { email } from '@/routes/password';

const props = defineProps<{
    status?: string;
}>();
</script>

<template>
    <Head title="Restore password" />

    <section class="relative flex min-h-0 flex-1 flex-col items-center justify-center px-5 py-10 sm:px-8 lg:px-12">
        <div class="w-full max-w-[24rem] -translate-y-4">
            <div
                v-if="props.status"
                class="mb-6 rounded-lg border border-success/25 bg-success/10 px-4 py-3 text-sm leading-6 text-success-foreground"
                role="props.status"
            >
                {{ props.status }}
            </div>

            <header class="mb-8">
                <div class="mb-5 grid size-11 place-items-center rounded-xl border border-border bg-surface text-primary shadow-raised">
                    <KeyRound class="size-5" />
                </div>
                <h1 class="text-3xl font-semibold tracking-[-0.03em]">Restore your password</h1>
                <p class="mt-2 text-sm leading-6 text-foreground-muted">Enter your email address and we will send you a password reset link.</p>
            </header>

            <Form
                v-bind="email.form()"
                v-slot="{ errors, processing }"
                class="space-y-6"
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
                            autofocus
                            required
                        />
                        </FieldContent>
                        <FieldError
                            v-if="errors.email"
                            :errors="[errors.email]"
                        />
                    </Field>
                </FieldGroup>

                <!-- Send reset link -->
                <Button
                    type="submit"
                    size="lg"
                    class="group w-full"
                    :disabled="processing"
                 variant="primary">
                    <span>{{ processing ? 'Sending…' : 'Send reset link' }}</span>
                    <ArrowRight class="transition-transform group-hover:translate-x-0.5" />
                </Button>

                <p class="flex items-center justify-center gap-2 text-center text-xs leading-5 text-foreground-subtle">
                    <ShieldCheck class="size-3.5 shrink-0" />
                    We will only use this address to recover your account.
                </p>
            </Form>

            <p class="mt-12 text-center text-sm text-foreground-muted">
                Remember your password?
                <Link
                    :href="login()"
                    class="rounded-sm font-medium text-primary underline-offset-4 transition-colors hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                    Sign in
                </Link>
            </p>
        </div>
    </section>
</template>
