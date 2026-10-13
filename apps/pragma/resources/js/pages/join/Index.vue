<script setup lang="ts">
import {Form, Head, Link} from '@inertiajs/vue3';
import {ArrowRight, DoorOpen, KeyRound, Plus} from '@lucide/vue';
import { Button } from 'workspace-packages/ui/button';
import { Card, CardContent } from 'workspace-packages/ui/card';
import { Field, FieldContent, FieldGroup, FieldLabel } from 'workspace-packages/ui/field';
import { InputGroup, InputGroupAddon, InputGroupInput } from 'workspace-packages/ui/input-group';
import {create} from "@/routes/sessions";
</script>

<template>

    <!-- eslint-disable strata/require-card-structure -->
    <Head>
        <title>Join a session</title>
    </Head>

    <!-- Join a session -->

    <div class="mx-auto flex min-h-full max-w-6xl items-center p-6">
        <section class="w-full space-y-6">
            <div class="flex items-center justify-between gap-4">
                <div>
                    <h1 class="mt-2 text-3xl font-semibold">Join a session</h1>
                    <p class="mt-2 text-sm text-foreground-muted">
                        Enter the code shared by your host to join.
                    </p>
                </div>

                <Form id="join-session" method="get" class="flex items-center gap-4">
                    <FieldGroup class="w-56 shrink-0">

                        <!-- Session Code -->
                        <Field orientation="vertical" :data-invalid="false">
                            <FieldLabel for="session-code" class="sr-only">Session Code</FieldLabel>
                            <FieldContent>
                                <InputGroup>
                                    <InputGroupAddon>
                                        <KeyRound class="size-4 text-foreground-subtle" />
                                    </InputGroupAddon>

                                    <InputGroupInput id="session-code" name="session_code" type="text" class="font-mono" placeholder="P135792" />
                                </InputGroup>
                            </FieldContent>
                        </Field>
                    </FieldGroup>

                    <!-- Join Session -->
                    <Button type="submit" variant="primary" size="default">
                        Join
                        <ArrowRight />
                    </Button>
                </Form>

            </div>
        </section>
    </div>
</template>
