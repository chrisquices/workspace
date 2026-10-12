<script setup lang="ts">
import { Form, Head } from '@inertiajs/vue3';
import { ArrowRight, KeyRound } from '@lucide/vue';
import { Button } from 'workspace-packages/ui/button';
import { Card, CardContent, CardDescription, CardTitle } from 'workspace-packages/ui/card';
import { Field, FieldGroup, FieldLabel } from 'workspace-packages/ui/field';
import { Input } from 'workspace-packages/ui/input';
</script>

<template>
    <Head />

    <!-- Join session -->
    <Card class="relative isolate h-full min-w-0 flex-1 items-center justify-center overflow-hidden rounded-2xl border border-border bg-surface noise-texture-none pt-0 shadow-popover!">
        <CardContent class="w-full max-w-lg text-center">

            <!-- Session access -->
            <CardTitle>Join a session</CardTitle>

            <!-- Session code instructions -->
            <CardDescription>
                Enter the code shared by your instructor to join their session.
            </CardDescription>

            <Form id="join-session" method="get">
                <FieldGroup>

                    <!-- Session code -->
                    <Field orientation="vertical">
                        <FieldLabel for="session-code" class="sr-only">Session code</FieldLabel>
                        <div class="relative">
                            <KeyRound
                                class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-foreground-subtle" />
                            <Input
                                id="session-code"
                                name="session_code"
                                type="text"
                                placeholder="Enter session code"
                                class="h-11 pl-10" />
                        </div>
                    </Field>
                </FieldGroup>

                <Button form="join-session" type="submit" class="w-full">
                    Join session
                    <ArrowRight />
                </Button>
            </Form>
        </CardContent>
    </Card>
</template>
