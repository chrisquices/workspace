<script setup lang="ts">
import { Form, Head } from '@inertiajs/vue3';
import { ref } from 'vue';
import { Eye, EyeOff } from '@lucide/vue';
import { FieldError } from 'workspace-packages/ui/field';
import { Button } from 'workspace-packages/ui/button';
import { Input } from 'workspace-packages/ui/input';
import { Label } from 'workspace-packages/ui/label';
import { Spinner } from 'workspace-packages/ui/spinner';
import { update } from '@/routes/password';

defineOptions({
    layout: {
        title: 'Reset password',
        description: 'Please enter your new password below',
    },
});

const props = defineProps<{
    token: string;
    email: string;
    passwordRules: string;
}>();

const inputEmail = ref(props.email);
const passwordIsVisible = ref(false);
const confirmationIsVisible = ref(false);
</script>

<template>
    <Form
        v-bind="update.form()"
        :transform="(data) => ({ ...data, token, email })"
        :reset-on-success="['password', 'password_confirmation']"
        v-slot="{ errors, processing }"
    >
        <Head title="Reset password" />

        <div class="grid gap-6">
            <div class="grid gap-2">
                <Label for="email">Email</Label>
                <Input
                    id="email"
                    type="email"
                    name="email"
                    autocomplete="email"
                    v-model="inputEmail"
                    class="mt-1 block w-full"
                    readonly
                />
                <FieldError :errors="[errors.email]" class="mt-2" />
            </div>

            <div class="grid gap-2">
                <Label for="password">Password</Label>
                <div class="relative">
                    <Input
                        :type="passwordIsVisible ? 'text' : 'password'"
                        required
                        id="password"
                        name="password"
                        autocomplete="new-password"
                        class="pr-11"
                        autofocus
                        placeholder="Password"
                        :passwordrules="passwordRules"
                    />

                    <!-- Toggle password visibility -->
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        class="absolute top-1/2 right-1.5 -translate-y-1/2"
                        :aria-label="
                            passwordIsVisible
                                ? 'Hide password'
                                : 'Show password'
                        "
                        :aria-pressed="passwordIsVisible"
                        @click="passwordIsVisible = !passwordIsVisible"
                    >
                        <EyeOff v-if="passwordIsVisible" class="size-4" />
                        <Eye v-else class="size-4" />
                    </Button>
                </div>
                <FieldError :errors="[errors.password]" />
            </div>

            <div class="grid gap-2">
                <Label for="password_confirmation"> Confirm password </Label>
                <div class="relative">
                    <Input
                        :type="confirmationIsVisible ? 'text' : 'password'"
                        required
                        id="password_confirmation"
                        name="password_confirmation"
                        autocomplete="new-password"
                        class="pr-11"
                        placeholder="Confirm password"
                        :passwordrules="passwordRules"
                    />

                    <!-- Toggle password confirmation visibility -->
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        class="absolute top-1/2 right-1.5 -translate-y-1/2"
                        :aria-label="
                            confirmationIsVisible
                                ? 'Hide password confirmation'
                                : 'Show password confirmation'
                        "
                        :aria-pressed="confirmationIsVisible"
                        @click="confirmationIsVisible = !confirmationIsVisible"
                    >
                        <EyeOff v-if="confirmationIsVisible" class="size-4" />
                        <Eye v-else class="size-4" />
                    </Button>
                </div>
                <FieldError :errors="[errors.password_confirmation]" />
            </div>

            <!-- Reset password -->
            <Button
                type="submit"
                class="mt-4 w-full"
                :disabled="processing"
                data-test="reset-password-button"
            >
                <Spinner v-if="processing" />
                Reset password
            </Button>
        </div>
    </Form>
</template>
