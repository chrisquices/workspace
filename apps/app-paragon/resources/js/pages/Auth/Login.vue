<script setup lang="ts">
import { Head, useForm } from "@inertiajs/vue3";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/primitives/avatar";
import { Field, FieldContent, FieldError, FieldLabel } from "@/components/primitives/field";
import { Form } from "@/components/primitives/form";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/primitives/input-otp";
import { submit } from "@/routes/login";
import paragonLogo from "@/../img/paragon.png";

const [profileImage] = Object.values(import.meta.glob<string>("/resources/img/avatar.{png,jpg,jpeg,webp}", { eager: true, import: "default" }));

// region --- PIN sign-in ----------------------------------------------------------------------------------------------
const login = useForm({
    email: "paragon@email.com",
    password: "",
});

function signIn(): void {
    if (login.processing || login.password.length !== 6) return;

    login.post(submit.url(), {
        onFinish: function () {
            login.reset("password");
        },
    });
}
// endregion
</script>

<template>
    <Head title="Login" />

    <section class="flex flex-1 items-center justify-center p-5 text-foreground">
        <!-- Login form -->
        <Form id="login-form" class="w-full max-w-md gap-8 sm:gap-10" :aria-busy="login.processing" @submit.prevent>
            <Avatar class="size-28 justify-self-center overflow-visible drop-shadow-lg sm:size-32">
                <AvatarImage v-if="profileImage" :src="profileImage" alt="Profile picture" />
                <AvatarFallback class="border-0 bg-transparent">
                    <img :src="paragonLogo" alt="Paragon" class="size-full object-contain" />
                </AvatarFallback>
            </Avatar>

            <Field orientation="vertical" :data-invalid="login.hasErrors">
                <FieldLabel for="login-pin" class="sr-only">Six-digit PIN</FieldLabel>
                <FieldContent>

                    <!-- PIN -->
                    <InputOTP
                        id="login-pin"
                        v-model="login.password"
                        name="password"
                        type="password"
                        inputmode="numeric"
                        autocomplete="current-password"
                        pattern="^[0-9]*$"
                        :maxlength="6"
                        :minlength="6"
                        :readonly="login.processing"
                        :aria-invalid="login.hasErrors"
                        :aria-describedby="login.hasErrors ? 'pin-error' : undefined"
                        class="w-full"
                        required
                        autofocus
                        @input="login.password && login.clearErrors()"
                        @complete="signIn">
                        <InputOTPGroup class="grid w-full grid-cols-6 gap-2 sm:gap-3">
                            <InputOTPSlot
                                v-for="index in 6"
                                :key="index"
                                :index="index - 1"
                                :aria-invalid="login.hasErrors"
                                class="min-h-20 w-full rounded-md border-l border-foreground/15 bg-surface/70 shadow-sm data-[active=true]:border-foreground/60 data-[active=true]:ring-foreground/10 sm:min-h-24">
                                <span aria-hidden="true" class="size-3.5 rounded-full bg-current sm:size-4" />
                            </InputOTPSlot>
                        </InputOTPGroup>
                    </InputOTP>

                    <FieldError v-if="login.hasErrors" id="pin-error" class="sr-only" :errors="[login.errors.password, login.errors.email]" />
                </FieldContent>
            </Field>
        </Form>
    </section>
</template>

<style></style>
