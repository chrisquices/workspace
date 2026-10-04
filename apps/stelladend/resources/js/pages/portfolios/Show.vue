<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
import { Pencil, Plus, Trash2, ArrowLeftRight } from '@lucide/vue';
import { toastFirstValidationError, useInertiaPlus, useInertiaPlusForm } from 'escore-packages/inertia-plus';
import { Page, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingTitle } from 'escore-packages/ui/page';
import { Button } from 'escore-packages/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from 'escore-packages/ui/dialog';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuLabel, ContextMenuSeparator, ContextMenuTrigger } from 'escore-packages/ui/context-menu';
import { Field, FieldContent, FieldDescription, FieldLabel } from 'escore-packages/ui/field';
import { Switch } from 'escore-packages/ui/switch';
import { Form } from 'escore-packages/ui/form';
import { Input } from 'escore-packages/ui/input';
import { Separator } from 'escore-packages/ui/separator';
import * as PortfolioController from '@/actions/App/Http/Controllers/PortfolioController';
import Holdings from '@/pages/portfolios/partials/Holdings.vue';
import Allocations from '@/pages/portfolios/partials/Allocations.vue';
import { StatCard, StatCardLabel, StatCardSecondaryValue, StatCardValue } from '@/components/app/StatCard';
import CreatePortfolioDialog from '@/pages/portfolios/partials/CreatePortfolioDialog.vue';
import type { Portfolio, PortfolioPageProps } from '@/types';

const props = defineProps<PortfolioPageProps>();

// region --- Component Logic --------------------------------------------------------------------------------------------------------------
const editPortfolioForm = useInertiaPlusForm({ openable: true, minimumLoading: true }, {
    originalIsDefault: false,

    uid: '',
    name: '',
    isDefault: false,
    isPublic: false,

    handleSubmit() {
        if (this.processing) return;
        if (!this.isDirty) {
            return;
        }

        this.submit();
    },

    submit() {
        this.patch(PortfolioController.update(this.uid).url, {
            preserveScroll: true,
            preserveState: true,

            onSuccess: () => this.hide()
        });
    }
});

const deletePortfolioForm = useInertiaPlusForm({ openable: true, minimumLoading: false }, {
    uid: '',

    handleSubmit() {
        if (this.processing) return;

        this.submit();
    },

    submit() {
        this.delete(PortfolioController.deleteMethod(this.uid).url, {
            preserveScroll: 'errors',
            preserveState: 'errors',

            onSuccess: () => this.hide(),
            onError: toastFirstValidationError
        });
    }
});

const showEditPortfolioForm = (portfolio: Portfolio): void => {
    editPortfolioForm.defaults({
        originalIsDefault: portfolio.isDefault,
        uid: portfolio.uid,
        name: portfolio.name,
        isDefault: portfolio.isDefault,
        isPublic: portfolio.isPublic
    });
    editPortfolioForm.resetAndClearErrors();
    editPortfolioForm.show();
};

const showDeletePortfolioForm = (portfolio: Portfolio): void => {
    deletePortfolioForm.defaults({ uid: portfolio.uid });
    deletePortfolioForm.resetAndClearErrors();
    deletePortfolioForm.show();
};

// region --- Stat Card Monthly/Annual Toggle ----------------------------------------------------------------------------------------------
const incomeView = useInertiaPlus({
    view: 'monthly' as 'monthly' | 'annual',
    cycleView() {
        this.view = this.view === 'monthly' ? 'annual' : 'monthly';
    }
});

// endregion
// endregion
</script>

<template>
    <Head :title="props.selectedPortfolio.name" />

    <Page>

        <!-- Portfolios Page -->
        <PageSection>
            <PageSectionHeading>
                <PageSectionHeadingTitle>
                    <span class="flex min-w-0 items-center gap-2 overflow-x-auto">
                        <span class="shrink-0">Portfolios</span>

                        <!-- Portfolios -->
                        <ContextMenu v-for="portfolioOption in props.portfolios" :key="portfolioOption.uid">
                            <ContextMenuTrigger as-child>
                                <Button type="button" as-child :variant="props.selectedPortfolio.uid === portfolioOption.uid ? 'accent' : 'secondary'" size="default" class="rounded-full tracking-wide">
                                    <Link class="max-w-40 truncate" :href="PortfolioController.show(portfolioOption.uid).url" prefetch>{{ portfolioOption.name }}</Link>
                                </Button>
                            </ContextMenuTrigger>

                            <ContextMenuContent class="w-48">

                                <!-- Label -->
                                <ContextMenuLabel class="max-w-40 truncate">{{ portfolioOption.name }}</ContextMenuLabel>

                                <!-- Separator -->
                                <ContextMenuSeparator />

                                <!-- Edit -->
                                <ContextMenuItem @select="showEditPortfolioForm(portfolioOption)">
                                    <Pencil aria-hidden="true" />
                                    Edit
                                </ContextMenuItem>

                                <!-- Delete -->
                                <ContextMenuItem @select="showDeletePortfolioForm(portfolioOption)">
                                    <Trash2 aria-hidden="true" />
                                    Delete
                                </ContextMenuItem>
                            </ContextMenuContent>
                        </ContextMenu>

                        <!-- Create Portfolio -->
                        <CreatePortfolioDialog>
                            <Button type="button" variant="secondary" size="icon" class="shrink-0 rounded-full">
                                <Plus />
                                <span class="sr-only">Create Portfolio</span>
                            </Button>
                        </CreatePortfolioDialog>
                    </span>

                </PageSectionHeadingTitle>
            </PageSectionHeading>

            <PageSectionContent>
                <div class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-4">

                    <!-- Total Portfolio Value -->
                    <StatCard>
                        <StatCardLabel>Total Portfolio Value</StatCardLabel>
                        <StatCardValue>{{ props.metrics.currentTotalValueFormatted }}</StatCardValue>
                        <StatCardSecondaryValue v-if="props.metrics.secondaryCurrency?.currentTotalValueFormatted" class="font-mono">{{ props.metrics.secondaryCurrency.currentTotalValueFormatted }}</StatCardSecondaryValue>
                    </StatCard>

                    <!-- Total Holdings Value -->
                    <StatCard>
                        <StatCardLabel>Total Holdings Value</StatCardLabel>
                        <StatCardValue>{{ props.metrics.currentMarketValueFormatted }}</StatCardValue>
                        <StatCardSecondaryValue v-if="props.metrics.secondaryCurrency?.currentMarketValueFormatted" class="font-mono">{{ props.metrics.secondaryCurrency.currentMarketValueFormatted }}</StatCardSecondaryValue>
                    </StatCard>

                    <!-- Total Cash Available -->
                    <StatCard>
                        <StatCardLabel>Total Cash Available</StatCardLabel>
                        <StatCardValue>{{ props.metrics.currentCashAvailableFormatted }}</StatCardValue>
                        <StatCardSecondaryValue v-if="props.metrics.secondaryCurrency?.currentCashAvailableFormatted" class="font-mono">{{ props.metrics.secondaryCurrency.currentCashAvailableFormatted }}</StatCardSecondaryValue>
                    </StatCard>

                    <!-- Monthly Income -->
                    <StatCard class="relative">

                        <!-- Toggle -->
                        <Button type="button" variant="ghost" size="icon-sm" class="absolute right-3 top-3" :aria-label="incomeView.view === 'monthly' ? 'Show annual income' : 'Show monthly income'" :title="incomeView.view === 'monthly' ? 'Show annual income' : 'Show monthly income'" @click="incomeView.cycleView()">
                            <ArrowLeftRight />
                        </Button>

                        <template v-if="incomeView.view === 'monthly'">
                            <StatCardLabel>Monthly Income</StatCardLabel>
                            <StatCardValue>{{ props.metrics.currentMonthlyIncomeFormatted || '—' }}</StatCardValue>
                            <StatCardSecondaryValue v-if="props.metrics.secondaryCurrency?.currentMonthlyIncomeFormatted" class="font-mono">{{ props.metrics.secondaryCurrency.currentMonthlyIncomeFormatted }}</StatCardSecondaryValue>
                        </template>

                        <template v-else>
                            <StatCardLabel>Annual Income</StatCardLabel>
                            <StatCardValue>{{ props.metrics.currentAnnualIncomeFormatted || '—' }}</StatCardValue>
                            <StatCardSecondaryValue v-if="props.metrics.secondaryCurrency?.currentAnnualIncomeFormatted" class="font-mono">{{ props.metrics.secondaryCurrency.currentAnnualIncomeFormatted }}</StatCardSecondaryValue>
                        </template>
                    </StatCard>
                </div>

                <!-- Allocations and Holdings -->
                <div class="mt-6 space-y-6">
                    <Allocations :allocations="props.allocations" />
                    <Holdings :portfolio="props.selectedPortfolio" :holdings="props.holdings" :params="props.params" />
                </div>
            </PageSectionContent>
        </PageSection>
    </Page>

    <!-- Edit Portfolio Dialog -->
    <Dialog :open="editPortfolioForm.isOpen" :dismissible="!editPortfolioForm.processing" @update:open="editPortfolioForm.setOpen" :processing="editPortfolioForm.processing">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Edit Portfolio</DialogTitle>
                <DialogDescription>Manage this portfolio’s settings.</DialogDescription>
            </DialogHeader>

            <Form id="edit-portfolio-form" @submit.prevent="editPortfolioForm.handleSubmit()">

                <!-- Name -->
                <Field :data-invalid="Boolean(editPortfolioForm.errors.name)">
                    <FieldLabel for="edit-portfolio-name">Name</FieldLabel>
                    <FieldContent>
                    <Input id="edit-portfolio-name" v-model="editPortfolioForm.name" name="name" type="text" required autocomplete="off" :disabled="editPortfolioForm.processing" :error="editPortfolioForm.errors.name" :aria-invalid="Boolean(editPortfolioForm.errors.name)" />
                    </FieldContent>
                </Field>

                <!-- Separator -->
                <Separator />

                <!-- Make Default -->
                <Field orientation="horizontal" :data-invalid="false">
                    <FieldContent>
                        <FieldLabel for="edit-portfolio-default">Make Default</FieldLabel>
                        <FieldDescription>Your default portfolio is the one that loads first when you open the portfolios page.</FieldDescription>
                    </FieldContent>

                    <Switch id="edit-portfolio-default" v-model="editPortfolioForm.isDefault" :disabled="editPortfolioForm.originalIsDefault || editPortfolioForm.processing" />
                </Field>
            </Form>

            <DialogFooter>

                <!-- Cancel -->
                <DialogClose as-child>
                    <Button type="button" variant="outline" :disabled="editPortfolioForm.processing" size="default">Cancel</Button>
                </DialogClose>

                <!-- Save Changes -->
                <Button type="submit" form="edit-portfolio-form" :loading="editPortfolioForm.processing" :disabled="editPortfolioForm.processing || !editPortfolioForm.isDirty" size="default" variant="primary">Save Changes</Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>

    <!-- Delete Portfolio Dialog -->
    <Dialog :open="deletePortfolioForm.isOpen" :processing="deletePortfolioForm.processing" :dismissible="!deletePortfolioForm.processing" @update:open="deletePortfolioForm.setOpen">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Delete Portfolio</DialogTitle>
                <DialogDescription>This deletes all holdings, transactions, cash movements, and received dividends. This action is irreversible.</DialogDescription>
            </DialogHeader>

            <DialogFooter>

                <!-- Cancel -->
                <DialogClose as-child>
                    <Button type="button" variant="outline" :disabled="deletePortfolioForm.processing" size="default">Cancel</Button>
                </DialogClose>

                <!-- Delete Portfolio -->
                <Button type="button" variant="destructive" :loading="deletePortfolioForm.processing" @click="deletePortfolioForm.handleSubmit()" size="default">
                    Delete Portfolio
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>
