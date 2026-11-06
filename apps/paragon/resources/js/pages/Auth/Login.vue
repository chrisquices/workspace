<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
import { ArrowRight, Eye, EyeOff, ShieldCheck, Sparkles } from '@lucide/vue';
import { ref } from 'vue';
import { useInertiaHelperForm } from 'workspace-packages/inertia-helper';
import { Button } from 'workspace-packages/ui/button';
import { Checkbox } from 'workspace-packages/ui/checkbox';
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from 'workspace-packages/ui/field';
import { Input } from 'workspace-packages/ui/input';
import { index as home } from '@/routes/home';
import { store } from '@/routes/login';
import { request } from '@/routes/password';

const props = defineProps<{
    canResetPassword: boolean;
    status?: string;
}>();

// region --- Login State ------------------------------------------------------------------------------------------------------------------
const passwordIsVisible = ref(false);
const loginForm = useInertiaHelperForm({
    config: { openable: false, minimumLoading: false },
    form: {
        email: import.meta.env.DEV ? 'user@email.com' : '',
        password: import.meta.env.DEV ? 'password' : '',
        remember: false,

        handleSubmit(): void {
            if (this.processing) return;

            this.submit();
        },

        submit(): void {
            this.post(store.url(), {
                onSuccess() {
                    loginForm.password = '';
                },
            });
        },
    },
});

function togglePasswordVisibility(): void {
    passwordIsVisible.value = !passwordIsVisible.value;
}

// endregion
</script>

<template>
    <div class="relative flex min-h-0 w-full flex-1 overflow-hidden text-foreground">
        <Head title="Login" />

        <!-- Authentication Panel -->
        <section class="relative flex min-h-0 flex-1 flex-col items-center justify-center px-5 pt-10 pb-24 sm:px-8 lg:px-12">
            <div class="w-full max-w-[24rem] -translate-y-4">

                <!-- Brand Link -->
                <header class="mb-12 flex justify-center">
                    <Link :href="home()" class="group flex w-fit items-center gap-3 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                        <span class="grid size-10 place-items-center rounded-xl border border-primary/20 bg-primary/10 text-primary shadow-raised transition-colors group-hover:bg-primary/15">
                            <Sparkles class="size-5" />
                        </span>
                        <span class="text-base font-semibold tracking-[0.18em] text-foreground">PARAGON</span>
                    </Link>
                </header>

                <!-- Session Status -->
                <div v-if="props.status" class="mb-6 rounded-lg border border-success/25 bg-success/10 px-4 py-3 text-sm leading-6 text-success-foreground" role="status">
                    {{ props.status }}
                </div>

                <!-- Form Heading -->
                <header class="mb-8">
                    <h1 class="text-3xl font-semibold tracking-[-0.03em]">Welcome back</h1>
                    <p class="mt-2 text-sm leading-6 text-foreground-muted">Sign in to your Paragon account.</p>
                </header>

                <!-- Login Form -->
                <form class="space-y-6" @submit.prevent="loginForm.handleSubmit()">
                    <FieldGroup class="gap-5">

                        <!-- Email address -->
                        <Field orientation="vertical" :data-invalid="Boolean(loginForm.errors.email)">
                            <FieldLabel for="email">Email address</FieldLabel>
                            <FieldContent>

                                <!-- Email address -->
                                <Input
                                    id="email"
                                    name="email"
                                    type="email"
                                    v-model="loginForm.email"
                                    placeholder="you@example.com"
                                    required
                                    autofocus
                                    autocomplete="email"
                                    class="h-11 bg-surface/60 px-3.5" />
                                <FieldError v-if="loginForm.errors.email" id="email-error" :errors="[loginForm.errors.email]" />
                            </FieldContent>
                        </Field>

                        <!-- Password -->
                        <Field orientation="vertical" :data-invalid="Boolean(loginForm.errors.password)">
                            <FieldLabel for="password">Password</FieldLabel>
                            <FieldContent>
                                <div class="relative">

                                    <!-- Password -->
                                    <Input
                                        id="password"
                                        name="password"
                                        :type="passwordIsVisible ? 'text' : 'password'"
                                        v-model="loginForm.password"
                                        placeholder="Enter your password"
                                        required
                                        autocomplete="current-password"
                                        class="h-11 bg-surface/60 px-3.5 pr-11" />

                                    <!-- Toggle password visibility -->
                                    <Button type="button" variant="ghost" size="icon-sm" class="absolute top-1/2 right-1.5 -translate-y-1/2 text-foreground-muted" @click="togglePasswordVisibility">
                                        <EyeOff v-if="passwordIsVisible" class="size-4" />
                                        <Eye v-else class="size-4" />
                                    </Button>
                                </div>
                                <FieldError v-if="loginForm.errors.password" id="password-error" :errors="[loginForm.errors.password]" />
                            </FieldContent>
                        </Field>

                        <!-- Keep me signed in -->
                        <Field orientation="horizontal" :data-invalid="false" class="gap-2.5">

                            <!-- Keep me signed in -->
                            <Checkbox id="remember" v-model:checked="loginForm.remember" name="remember" />
                            <FieldLabel for="remember" class="cursor-pointer text-sm text-foreground-muted">Keep me signed in</FieldLabel>
                            <FieldContent class="items-end">
                                <div>
                                    <Link v-if="props.canResetPassword" :href="request()" class="rounded-sm text-sm font-medium text-primary underline-offset-4 transition-colors hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
                                        Forgot password?
                                    </Link>
                                </div>
                            </FieldContent>
                        </Field>
                    </FieldGroup>

                    <!-- Submit Button -->
                    <Button type="submit" variant="primary" data-test="login-button" size="lg" class="group w-full" :disabled="loginForm.processing">
                        <span>
                            {{ loginForm.processing ? 'Signing in…' : 'Sign in' }}
                        </span>
                        <ArrowRight class="transition-transform group-hover:translate-x-0.5" />
                    </Button>
                </form>
            </div>

            <!-- Security Note -->
            <p class="absolute inset-x-5 bottom-10 flex items-center justify-center gap-2 text-center text-xs leading-5 text-foreground-subtle">
                <ShieldCheck class="size-3.5 shrink-0" />
                Your session is protected with secure authentication.
            </p>
        </section>
    </div>
</template>
