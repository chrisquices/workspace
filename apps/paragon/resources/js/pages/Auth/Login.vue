<script setup lang="ts">
import { Head, Link, useForm } from "@inertiajs/vue3";
import { ArrowRight, Eye, EyeOff, ShieldCheck } from "@lucide/vue";
import { reactive } from "vue";
import { Button } from "workspace-packages/ui/button";
import { Checkbox } from "workspace-packages/ui/checkbox";
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from "workspace-packages/ui/field";
import { Form } from "workspace-packages/ui/form";
import { Input } from "workspace-packages/ui/input";
import { index as home } from "@/routes/home";
import { submit } from "@/routes/login";
import { index as request } from "@/routes/forgot-password";
import paragonLogo from "@/../img/paragon.png";

const props = defineProps<{
    canResetPassword: boolean
    status?: string
}>();

// region --- Login State ----------------------------------------------------------------------------------------------
const passwordVisibility = reactive({
    isVisible: false,

    toggle(): void {
        passwordVisibility.isVisible = !passwordVisibility.isVisible;
    },
});

const login = reactive({
    form: useForm({
        email: import.meta.env.DEV ? "user@email.com" : "",
        password: import.meta.env.DEV ? "password" : "",
        remember: false,
    }),

    submit(): void {
        if (login.form.processing) return;

        login.form.post(submit.url(), {
            onSuccess: function () {
                login.form.password = "";
            },
        });
    },
});
// endregion

</script>

<template>
    <Head title="Login" />

    <div class="relative flex min-h-0 w-full flex-1 overflow-hidden text-foreground">

        <!-- Authentication Panel -->
        <section class="relative flex min-h-0 flex-1 flex-col items-center justify-center px-5 pt-10 pb-24 sm:px-8 lg:px-12">
            <div class="w-full max-w-[24rem] -translate-y-4">

                <!-- Brand Link -->
                <header class="mb-12 flex justify-center">
                    <Link :href="home()" class="group flex w-fit items-center gap-1 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                        <span class="grid size-8 place-items-center">
                            <img :src="paragonLogo" alt="" class="size-8 object-contain">
                        </span>

                        <span class="text-2xl font-medium tracking-[0.1em] text-foreground pt-3 [font-family:'Space_Grotesk',sans-serif]">ARAGON</span>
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
                <Form id="login-form" class="block space-y-6" @submit.prevent="login.submit()">
                    <FieldGroup class="gap-5">

                        <!-- Email address -->
                        <Field orientation="vertical" :data-invalid="Boolean(login.form.errors.email)">
                            <FieldLabel for="login-form-email">Email address</FieldLabel>
                            <FieldContent>

                                <!-- Email address -->
                                <Input
                                    id="login-form-email"
                                    type="email"
                                    name="email"
                                    class="h-11 bg-surface/60 px-3.5"
                                    v-model="login.form.email"
                                    placeholder="you@example.com"
                                    required
                                    autofocus
                                    autocomplete="email" />

                                <FieldError v-if="login.form.errors.email" id="email-error" :errors="[login.form.errors.email]" />
                            </FieldContent>
                        </Field>

                        <!-- Password -->
                        <Field orientation="vertical" :data-invalid="Boolean(login.form.errors.password)">
                            <FieldLabel for="login-form-password">Password</FieldLabel>
                            <FieldContent>
                                <div class="relative">

                                    <!-- Password -->
                                    <Input
                                        id="login-form-password"
                                        :type="passwordVisibility.isVisible ? 'text' : 'password'"
                                        name="password"
                                        class="h-11 bg-surface/60 px-3.5 pr-11"
                                        v-model="login.form.password"
                                        placeholder="Enter your password"
                                        required
                                        autocomplete="current-password" />

                                    <!-- Toggle password visibility -->
                                    <Button type="button" variant="ghost" size="icon-sm" class="absolute top-1/2 right-1.5 -translate-y-1/2 text-foreground-muted" @click.exact="passwordVisibility.toggle">
                                        <EyeOff v-if="passwordVisibility.isVisible" />
                                        <Eye v-else />
                                        <span class="sr-only">Toggle password visibility</span>
                                    </Button>
                                </div>

                                <FieldError v-if="login.form.errors.password" id="password-error" :errors="[login.form.errors.password]" />
                            </FieldContent>
                        </Field>

                        <!-- Keep me signed in -->
                        <Field orientation="horizontal" class="gap-2.5" :data-invalid="false">

                            <!-- Keep me signed in -->
                            <Checkbox id="login-form-remember" name="remember" v-model="login.form.remember" />

                            <FieldLabel for="login-form-remember" class="cursor-pointer text-sm text-foreground-muted">Keep me signed in</FieldLabel>
                            <FieldContent class="items-end">
                                <div>
                                    <Link v-if="props.canResetPassword" :href="request()" class="rounded-sm text-sm font-medium text-primary underline-offset-4 transition-colors hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
                                        Forgot password?
                                    </Link>
                                </div>
                            </FieldContent>
                        </Field>
                    </FieldGroup>

                    <!-- Sign in -->
                    <Button type="submit" variant="primary" size="lg" class="group w-full" :disabled="login.form.processing" data-test="login-button">
                        <ArrowRight class="order-last transition-transform group-hover:translate-x-0.5" />
                        <span class="sr-only">Sign in</span>
                        <span>{{ login.form.processing ? 'Signing in…' : 'Sign in' }}</span>
                    </Button>
                </Form>
            </div>

            <!-- Security Note -->
            <p class="absolute inset-x-5 bottom-10 flex items-center justify-center gap-2 text-center text-xs leading-5 text-foreground-subtle">
                <ShieldCheck class="size-3.5" />
                Your session is protected with secure authentication.
            </p>
        </section>
    </div>
</template>

<style></style>
