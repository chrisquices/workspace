<script setup lang="ts">
import { Form, Head, Link } from '@inertiajs/vue3';
import { ArrowRight, Eye, EyeOff, ShieldCheck, Sparkles } from '@lucide/vue';
import { ref } from 'vue';
import { Button } from 'escore-packages/ui/button';
import { Checkbox } from 'escore-packages/ui/checkbox';
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from 'escore-packages/ui/field';
import { Input } from 'escore-packages/ui/input';
import { home, register } from '@/routes';
import { store } from '@/routes/login';
import { request } from '@/routes/password';

const props = defineProps<{
  canResetPassword: boolean;
  status?: string;
}>();

// region --- Component Logic --------------------------------------------------------------------------------------------------------------
const passwordIsVisible = ref(false);
// endregion
</script>

<template>
  <Head title="Login" />

  <main class="relative flex min-h-0 w-full flex-1 overflow-hidden text-foreground">

    <!-- Authentication Panel -->
    <section class="relative flex min-h-0 flex-1 flex-col items-center justify-center px-5 py-10 sm:px-8 lg:px-12">
      <div class="w-full max-w-[24rem] -translate-y-4">

        <!-- Brand Link -->
        <header class="mb-12 flex justify-center">
          <Link
             :href="home().url"
            class="group flex w-fit items-center gap-3 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            aria-label="Stelladend home"
          >
                        <span class="grid size-10 place-items-center rounded-xl border border-primary/20 bg-primary/10 text-primary shadow-raised transition-colors group-hover:bg-primary/15">
                            <Sparkles class="size-5" />
                        </span>
            <span class="text-base font-semibold tracking-[0.18em] text-foreground">STELLADEND</span>
          </Link>
        </header>

        <!-- Session Status -->
        <div
          v-if="props.status"
          class="mb-6 rounded-lg border border-success/25 bg-success/10 px-4 py-3 text-sm leading-6 text-success-foreground"
          role="props.status"
        >
          {{ props.status }}
        </div>

        <!-- Form Heading -->
        <header class="mb-8">
          <h2 class="text-3xl font-semibold tracking-[-0.03em]">Welcome back</h2>
          <p class="mt-2 text-sm leading-6 text-foreground-muted">Sign in to review your portfolio and dividend income.</p>
        </header>

        <!-- Login Form -->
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
                autofocus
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
                  autocomplete="current-password"
                  placeholder="Enter your password"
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
              <FieldError
                v-if="errors.password"
                :errors="[errors.password]"
              />
            </Field>

            <!-- Login Options -->
            <div class="flex items-center justify-between gap-4">
              <label class="flex cursor-pointer items-center gap-2.5 text-sm text-foreground-muted">
                <Checkbox name="remember" />
                <span>Keep me signed in</span>
              </label>
              <Link
                v-if="props.canResetPassword"
                :href="request()"
                class="rounded-sm text-sm font-medium text-primary underline-offset-4 transition-colors hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                Forgot password?
              </Link>
            </div>
          </FieldGroup>

          <!-- Submit Button -->
          <Button
            type="submit"
            size="lg"
            class="group w-full"
            :disabled="processing"
           variant="primary">
            <span>{{ processing ? 'Signing in…' : 'Sign in' }}</span>
            <ArrowRight class="transition-transform group-hover:translate-x-0.5" />
          </Button>
        </Form>

        <!-- Sign-Up Link -->
        <p class="mt-8 text-center text-sm text-foreground-muted">
          Don’t have an account?
          <Link
            :href="register()"
            class="ml-1 rounded-sm font-medium text-primary underline-offset-4 transition-colors hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            Create account
          </Link>
        </p>
      </div>

      <!-- Security Note -->
      <p class="absolute inset-x-5 bottom-10 flex items-center justify-center gap-2 text-center text-xs leading-5 text-foreground-subtle">
        <ShieldCheck class="size-3.5 shrink-0" />
        Your session is protected with secure authentication.
      </p>
    </section>
  </main>
</template>
