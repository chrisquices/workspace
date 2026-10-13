<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
import { ArrowLeft, ArrowUpRight, Building2, Check } from '@lucide/vue';
import { Button } from 'workspace-packages/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from 'workspace-packages/ui/card';
import { Field, FieldContent, FieldGroup, FieldLabel } from 'workspace-packages/ui/field';
import { Input } from 'workspace-packages/ui/input';
import { Textarea } from 'workspace-packages/ui/textarea';
import { index as home } from '@/actions/App/Http/Controllers/HomeController';
</script>

<template>
    <main id="main-content" class="public-container public-section booking-page">
        <Head>
            <title>Get a quote</title>
            <meta name="description" content="Request a quote for bringing Pragma’s learning environment to your school or college. Tell us about your classes, students, and teaching needs." />
        </Head>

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
                    <form class="space-y-7" @submit.prevent>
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
                                        placeholder="Your name"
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
                                        placeholder="you@college.edu"
                                        autocomplete="email"
                                        class="h-12" />
                                </FieldContent>
                            </Field>

                            <!-- What are your teaching needs? -->
                            <Field orientation="vertical" :data-invalid="false">
                                <FieldLabel for="quote-description">What are your teaching needs?</FieldLabel>
                                <FieldContent>

                                    <!-- Description input -->
                                    <Textarea id="quote-description" name="description" placeholder="Tell us about your school or college, class sizes, and the programming lessons you teach." rows="5" class="min-h-40 resize-y leading-6" />
                                </FieldContent>
                            </Field>
                        </FieldGroup>

                        <div class="space-y-3">

                            <!-- Request a quote -->
                            <Button type="button" variant="primary" size="lg" disabled class="public-button w-full justify-between">
                                Request a quote
                                <ArrowUpRight class="size-4" />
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
