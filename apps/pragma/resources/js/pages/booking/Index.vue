<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import { Check, LoaderCircle } from '@lucide/vue';
import { computed, onUnmounted } from 'vue';
import { toast, Toaster } from 'vue-sonner';
import { useInertiaPlusForm } from 'workspace-packages/inertia-plus';
import { Button } from 'workspace-packages/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from 'workspace-packages/ui/card';
import { Field, FieldContent, FieldGroup, FieldLabel } from 'workspace-packages/ui/field';
import { Input } from 'workspace-packages/ui/input';
import { Textarea } from 'workspace-packages/ui/textarea';
import 'vue-sonner/style.css';

let submissionTimeout: ReturnType<typeof setTimeout> | null = null;

const requestQuoteForm = useInertiaPlusForm(
    { openable: false, minimumLoading: false },
    {
        name: '',
        email: '',
        description: '',

        handleSubmit(): void {
            if (this.processing) return;

            this.name = this.name.trim();
            this.email = this.email.trim();
            this.description = this.description.trim();

            if (!canRequestQuote.value) {
                return;
            }

            this.submit();
        },

        submit(): void {
            this.processing = true;

            submissionTimeout = setTimeout(() => {
                submissionTimeout = null;
                this.processing = false;
                toast.success('Your quote request has been sent.');
            }, 1000);
        },
    }
);

const canRequestQuote = computed(function () {
    return requestQuoteForm.name.trim() !== ''
        && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(requestQuoteForm.email.trim())
        && requestQuoteForm.description.trim() !== '';
});

const toastOptions = {
    style: {
        background: 'var(--popover)',
        color: 'var(--foreground)',
        borderColor: 'var(--border)',
        fontFamily: 'var(--font-sans)',
    },
};

onUnmounted(function () {
    if (submissionTimeout !== null) {
        clearTimeout(submissionTimeout);
    }
});
</script>

<template>
    <main id="main-content" class="public-container public-section booking-page">
        <Head>
            <title>Get a quote</title>
            <meta name="description" content="Request a quote for bringing Pragma’s learning environment to your school or college. Tell us about your classes, students, and teaching needs." />
        </Head>

        <Toaster theme="dark" position="bottom-right" :toast-options="toastOptions" />

        <div class="booking-grid">
            <section class="space-y-7">
                <h1 class="booking-heading">Bring Pragma<br />to your <span class="text-accent">classroom.</span></h1>
                <p class="public-copy max-w-md">Tell us about your classes, the students you teach, and the instructors who will host sessions. We’ll discuss a quote for your institution.</p>
                <ul class="space-y-4 pt-3 text-sm text-foreground-muted">
                    <li class="flex items-center gap-3"><Check class="size-4 text-accent" /> Your curriculum and exercises</li>
                    <li class="flex items-center gap-3"><Check class="size-4 text-accent" /> A learning environment for beginners</li>
                    <li class="flex items-center gap-3"><Check class="size-4 text-accent" /> A quote for your school or college</li>
                </ul>
            </section>

            <!-- Tell us about your classes. -->
            <Card class="booking-card">
                <CardHeader>
                    <CardTitle class="text-2xl font-medium tracking-tight">Tell us about your classes.</CardTitle>
                    <CardDescription class="mt-2 leading-6">Your contact details and what your institution needs.</CardDescription>
                </CardHeader>

                <CardContent>
                    <form class="space-y-7" @submit.prevent="requestQuoteForm.handleSubmit()">
                        <FieldGroup class="gap-6">

                            <!-- Name -->
                            <Field orientation="vertical" :data-invalid="false">
                                <FieldLabel for="quote-name">Name</FieldLabel>
                                <FieldContent>

                                    <!-- Name input -->
                                    <Input
                                        id="quote-name"
                                        name="name"
                                        type="text"
                                        v-model="requestQuoteForm.name"
                                        placeholder="Your name"
                                        required
                                        :disabled="requestQuoteForm.processing"
                                        autocomplete="name"
                                        class="h-12" />
                                </FieldContent>
                            </Field>

                            <!-- Email -->
                            <Field orientation="vertical" :data-invalid="false">
                                <FieldLabel for="quote-email">Email</FieldLabel>
                                <FieldContent>

                                    <!-- Email input -->
                                    <Input
                                        id="quote-email"
                                        name="email"
                                        type="email"
                                        v-model="requestQuoteForm.email"
                                        placeholder="you@college.edu"
                                        required
                                        :disabled="requestQuoteForm.processing"
                                        autocomplete="email"
                                        class="h-12" />
                                </FieldContent>
                            </Field>

                            <!-- What are your teaching needs? -->
                            <Field orientation="vertical" :data-invalid="false">
                                <FieldLabel for="quote-description">What are your teaching needs?</FieldLabel>
                                <FieldContent>

                                    <!-- Description input -->
                                    <Textarea id="quote-description" v-model="requestQuoteForm.description" name="description" placeholder="Tell us about your school or college, class sizes, and the programming lessons you teach." required :disabled="requestQuoteForm.processing" rows="5" class="min-h-40 resize-y leading-6" />
                                </FieldContent>
                            </Field>
                        </FieldGroup>

                        <div class="space-y-3">

                            <!-- Send quote request -->
                            <Button type="submit" variant="primary" size="lg" :disabled="!canRequestQuote || requestQuoteForm.processing" class="public-button w-full justify-center">
                                {{ requestQuoteForm.processing ? 'Sending…' : 'Send quote request' }}
                                <LoaderCircle v-if="requestQuoteForm.processing" class="size-4 motion-safe:animate-spin" />
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>
        </div>
    </main>
</template>

<style scoped>
.booking-page {
    min-height: 75svh;
}

.booking-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    align-items: start;
    gap: 5rem;
    padding-top: 3.5rem;
}

.booking-heading {
    font-size: clamp(2.75rem, 4.8vw, 4.4rem);
    font-weight: 500;
    line-height: 1.06;
    letter-spacing: -0.06em;
}

.booking-card {
    gap: 2rem;
    border-radius: var(--radius-xl);
    padding: 2rem 0;
    background: var(--surface);
    box-shadow: var(--shadow-surface);
}

@media (max-width: 900px) {
    .booking-grid {
        grid-template-columns: 1fr;
        gap: 3rem;
    }

    .booking-card {
        max-width: 40rem;
    }
}
</style>
