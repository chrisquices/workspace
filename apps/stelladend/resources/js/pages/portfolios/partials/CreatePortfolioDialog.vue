<script setup lang="ts">
import { useInertiaPlusForm } from 'escore-packages/inertia-plus';
import { ToggleGroup, ToggleGroupItem } from 'escore-packages/ui/toggle-group';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from 'escore-packages/ui/dialog';
import { Input } from 'escore-packages/ui/input';
import { Field, FieldContent, FieldError, FieldLabel } from 'escore-packages/ui/field';
import { Button } from 'escore-packages/ui/button';
import { Form } from 'escore-packages/ui/form';
import * as PortfolioController from '@/actions/App/Http/Controllers/PortfolioController';
import type { PortfolioMode } from '@/types';

// region --- Component Logic --------------------------------------------------------------------------------------------------------------
const createPortfolioDialog = useInertiaPlusForm({ openable: true, minimumLoading: true }, {
    name: '',
    mode: null as PortfolioMode | null,

    handleSubmit() {
        if (this.processing) return;
        if (!this.isDirty || !this.mode) {
            return;
        }

        this.submit();
    },

    submit() {
        this.post(PortfolioController.store().url, {
            preserveScroll: true,
            preserveState: 'errors',

            onSuccess: () => {
                this.hide();
            }
        });
    }
});

// endregion
</script>

<template>

    <!-- New Portfolio Dialog -->
    <Dialog :open="createPortfolioDialog.isOpen" :dismissible="!createPortfolioDialog.processing" :processing="createPortfolioDialog.processing" @update:open="createPortfolioDialog.setOpen">

        <DialogTrigger as-child>
            <slot />
        </DialogTrigger>

        <DialogContent class="sm:max-w-2xl">
            <DialogHeader>
                <DialogTitle>New Portfolio</DialogTitle>
                <DialogDescription>Name your portfolio and choose how its holdings will be managed.</DialogDescription>
            </DialogHeader>

            <Form id="create-portfolio-form" @submit.prevent="createPortfolioDialog.handleSubmit()">

                <!-- Name -->
                <Field :data-invalid="Boolean(createPortfolioDialog.errors.name)">
                    <FieldLabel for="new-portfolio-name">Name</FieldLabel>
                    <FieldContent>
                        <Input id="new-portfolio-name" v-model="createPortfolioDialog.name" name="name" type="text" placeholder="My New Portfolio" autocomplete="off" required
                               :disabled="createPortfolioDialog.processing" :error="createPortfolioDialog.errors.name" :aria-invalid="Boolean(createPortfolioDialog.errors.name)" />
                    </FieldContent>
                </Field>

                <!-- Select a mode -->
                <Field :data-invalid="Boolean(createPortfolioDialog.errors.mode)">
                    <FieldLabel for="portfolio-mode">Select a mode</FieldLabel>

                    <ToggleGroup id="portfolio-mode" v-model="createPortfolioDialog.mode" aria-labelledby="portfolio-mode-label" :data-invalid="Boolean(createPortfolioDialog.errors.mode)"
                                 :disabled="createPortfolioDialog.processing" type="single" variant="outline" :spacing="4" class="grid w-full grid-cols-1 sm:grid-cols-2">

                        <!-- Simple Portfolio -->
                        <ToggleGroupItem value="simple" class="h-full flex-col items-start justify-start gap-3 whitespace-normal p-4 text-left font-medium">
                            <span class="font-semibold">Simple Portfolio</span>
                            <span class="text-sm text-foreground-muted">Manually record holdings by entering the security, number of shares, and average share price.</span>
                            <span class="text-sm text-foreground-muted">Does not track transactions, cash movements, received dividends, or reinvested dividends.</span>
                        </ToggleGroupItem>

                        <!-- Advanced Portfolio -->
                        <ToggleGroupItem value="advanced" class="h-full flex-col items-start justify-start gap-3 whitespace-normal p-4 text-left font-medium">
                            <span class="font-semibold">Advanced Portfolio</span>
                            <span class="text-sm text-foreground-muted">Provides the most accurate performance, income tracking, and portfolio analysis.</span>
                            <ul class="list-disc space-y-1 pl-5 text-sm text-foreground-muted">
                                <li>Import brokerage CSV files</li>
                                <li>Manage transactions</li>
                                <li>Manage cash movements</li>
                                <li>View received dividends</li>
                                <li>Track deposits, withdrawals, and reinvested dividends</li>
                            </ul>
                        </ToggleGroupItem>
                    </ToggleGroup>
                    <FieldError
                        v-if="createPortfolioDialog.errors.mode"
                        :errors="[createPortfolioDialog.errors.mode]"
                    />
                </Field>
            </Form>

            <DialogFooter>

                <!-- Cancel !-->
                <DialogClose as-child>
                    <Button type="button" variant="outline" :disabled="createPortfolioDialog.processing" size="default">Cancel</Button>
                </DialogClose>

                <!-- Save -->
                <Button
                    type="submit"
                    form="create-portfolio-form"
                    :disabled="!createPortfolioDialog.mode || createPortfolioDialog.processing"
                    :loading="createPortfolioDialog.processing"
                    size="default" variant="primary">
                    Save
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>
