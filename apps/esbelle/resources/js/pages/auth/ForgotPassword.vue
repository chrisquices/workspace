<script setup lang="ts">
import { Form, Head, Link } from '@inertiajs/vue3';
import { FieldError } from 'workspace-packages/ui/field';
import { Button } from 'workspace-packages/ui/button';
import { Input } from 'workspace-packages/ui/input';
import { Label } from 'workspace-packages/ui/label';
import { Spinner } from 'workspace-packages/ui/spinner';
import { login } from '@/routes';
import { email } from '@/routes/password';

defineOptions({
    layout: {
        title: 'Forgot password',
        description: 'Enter your email to receive a password reset link',
    },
});

defineProps<{
    status?: string;
}>();
</script>

<template>
    <div>
        <Head title="Forgot password" />

        <div
            v-if="status"
            class="mb-4 text-center text-sm font-medium text-green-600"
        >
            {{ status }}
        </div>

        <div class="space-y-6">
            <Form v-bind="email.form()" v-slot="{ errors, processing }">
                <div class="grid gap-2">
                    <Label for="email">Email address</Label>
                    <Input
                        id="email"
                        type="email"
                        name="email"
                        autocomplete="email"
                        required
                        autofocus
                        placeholder="email@example.com"
                    />
                    <FieldError :errors="[errors.email]" />
                </div>

                <div class="my-6 flex items-center justify-start">

                    <!-- Email password reset link -->
                    <Button
                        type="submit"
                        class="w-full"
                        :disabled="processing"
                        data-test="email-password-reset-link-button"
                    >
                        <Spinner v-if="processing" />
                        Email password reset link
                    </Button>
                </div>
            </Form>

            <div class="text-muted-foreground space-x-1 text-center text-sm">
                <span>Or, return to</span>
                <Link
                    :href="login()"
                    class="text-primary font-medium underline-offset-4 hover:underline"
                    >log in</Link
                >
            </div>
        </div>
    </div>
</template>
