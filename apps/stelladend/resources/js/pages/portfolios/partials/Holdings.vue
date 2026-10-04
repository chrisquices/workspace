<script setup lang="ts">
import { ref } from 'vue';
import { toast } from 'vue-sonner';
import { toastFirstValidationError, toastFlashMessages, useInertiaPlus, useInertiaPlusForm } from 'escore-packages/inertia-plus';
import { Alert, AlertDescription, AlertTitle } from 'escore-packages/ui/alert';
import { ChevronDown, Pencil, Plus, Trash2, Upload } from '@lucide/vue';
import { Field, FieldContent, FieldLabel } from 'escore-packages/ui/field';
import { Input } from 'escore-packages/ui/input';
import { Badge } from 'escore-packages/ui/badge';
import { Button } from 'escore-packages/ui/button';
import { Caption } from 'escore-packages/ui/caption';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from 'escore-packages/ui/card';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from 'escore-packages/ui/dialog';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from 'escore-packages/ui/empty';
import { Form } from 'escore-packages/ui/form';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from 'escore-packages/ui/table';
import {
    Combobox,
    ComboboxAnchor,
    ComboboxEmpty,
    ComboboxGroup,
    ComboboxInput,
    ComboboxItem,
    ComboboxList,
    ComboboxTrigger,
    ComboboxViewport
} from 'escore-packages/ui/combobox';
import { Avatar, AvatarFallback, AvatarImage } from 'escore-packages/ui/avatar';
import * as PortfolioController from '@/actions/App/Http/Controllers/PortfolioController';
import { SecurityAvatar } from '@/components/app/SecurityAvatar';
import schwabLogoUrl from '@img/brokerages/schwab.png';
import fidelityLogoUrl from '@img/brokerages/fidelity.png';
import robinhoodLogoUrl from '@img/brokerages/robinhood.png';
import vanguardLogoUrl from '@img/brokerages/vanguard.png';
import interactiveBrokersLogoUrl from '@img/brokerages/interactive_brokers.png';
import * as SecurityController from '@/actions/App/Http/Controllers/SecurityController';
import * as PortfolioHoldingController from '@/actions/App/Http/Controllers/PortfolioHoldingController';
import type { ManagePortfolioHolding, PortfolioHoldingSortBy, PortfolioHoldingsProps, SecuritySearchResult } from '@/types';

const props = defineProps<PortfolioHoldingsProps>();

// region --- Component Logic --------------------------------------------------------------------------------------------------------------
const brokerages = [
    { id: 'schwab', name: 'Schwab', logoUrl: schwabLogoUrl },
    { id: 'fidelity', name: 'Fidelity', logoUrl: fidelityLogoUrl },
    { id: 'robinhood', name: 'Robinhood', logoUrl: robinhoodLogoUrl },
    { id: 'vanguard', name: 'Vanguard', logoUrl: vanguardLogoUrl },
    { id: 'interactive_brokers', name: 'Interactive Brokers', logoUrl: interactiveBrokersLogoUrl }
] as const;

const csvFileInputElement = ref<HTMLInputElement | null>(null);

const holdingSorting = useInertiaPlus({
    sortBy: props.params.sortBy,
    sortDirection: props.params.sortDirection,

    ariaSort(sortBy: PortfolioHoldingSortBy): 'ascending' | 'descending' | 'none' {
        if (this.sortBy !== sortBy) return 'none';

        return this.sortDirection === 'asc' ? 'ascending' : 'descending';
    },

    sort(sortBy: PortfolioHoldingSortBy) {
        if (this.sortBy === sortBy) {
            this.sortDirection = this.sortDirection === 'desc' ? 'asc' : 'desc';
        } else {
            this.sortBy = sortBy;
            this.sortDirection = 'desc';
        }

        this.reload({
            data: {
                sortBy: this.sortBy,
                sortDirection: this.sortDirection
            },
            only: ['params', 'holdings']
        });
    }
});

const importPortfolioForm = useInertiaPlusForm({ openable: true, minimumLoading: true }, {
    portfolioUid: props.portfolio.uid,
    brokerage: null as string | null,
    file: null as File | null,

    handleSubmit() {
        if (this.processing) return;
        if (!this.isDirty || !this.file) return;

        this.submit();
    },

    submit() {
        this.post(PortfolioController.importFromCsv(props.portfolio.uid).url, {
            forceFormData: true,
            preserveScroll: true,
            preserveState: true,
            onSuccess: (responsePage) => {
                toastFlashMessages(responsePage);
                this.hide();
            },
            onError: (errors) => toastFirstValidationError(errors)
        });
    }
});

const selectBrokerage = (brokerage: string): void => {
    importPortfolioForm.brokerage = brokerage;

    if (csvFileInputElement.value) {
        csvFileInputElement.value.value = '';
        csvFileInputElement.value.click();
    }
};

const handlePortfolioFileUpload = (event: Event): void => {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv')) {
        input.value = '';
        toast.error('Please select a valid CSV file');

        return;
    }

    importPortfolioForm.file = file;
};

const manageHoldingsForm = useInertiaPlusForm({ openable: true, minimumLoading: true }, {
    holdings: [] as ManagePortfolioHolding[],
    newHolding: {
        security: null as SecuritySearchResult | null,
        shares: '',
        averagePrice: ''
    },

    handleSubmit() {
        if (this.processing) return;
        if (!this.isDirty) return;

        this.transform(() => ({
            holdings: this.holdings.map((holding) => ({
                securityUid: holding.security.uid,
                shares: holding.currentSharesOwned,
                averagePrice: holding.currentAveragePrice
            }))
        }));

        this.submit();
    },

    submit() {
        this.post(PortfolioHoldingController.update(props.portfolio.uid).url, {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => {
                this.hide();
                toast.success('Holdings updated');
            }
        });
    }
});

const holdingError = (index: number, field: 'shares' | 'averagePrice'): string | undefined =>
    manageHoldingsForm.errors[`holdings.${index}.${field}`];

const showManageHoldingsForm = (): void => {
    manageHoldingsForm.holdings = props.holdings.items.map((holding) => ({
        ...holding,
        security: { ...holding.security }
    }));
    manageHoldingsForm.newHolding.security = null;
    manageHoldingsForm.newHolding.shares = '';
    manageHoldingsForm.newHolding.averagePrice = '';
    manageHoldingsForm.defaults({
        holdings: manageHoldingsForm.holdings.map((holding) => ({ ...holding, security: { ...holding.security } })),
        newHolding: { security: null, shares: '', averagePrice: '' }
    });
    manageHoldingsForm.resetAndClearErrors();
    securitySearch.reset();
    manageHoldingsForm.show();
};

const storeHolding = (): void => {
    const security = manageHoldingsForm.newHolding.security;
    const shares = Number(manageHoldingsForm.newHolding.shares);
    const averagePrice = Number(manageHoldingsForm.newHolding.averagePrice);

    if (!security) {
        toast.error('Select a security');

        return;
    }
    if (shares <= 0) {
        toast.error('Shares must be greater than zero');

        return;
    }
    if (averagePrice < 0) {
        toast.error('Average price cannot be negative');

        return;
    }

    manageHoldingsForm.holdings.push({
        currentSharesOwned: shares,
        currentAveragePrice: averagePrice,
        security: { uid: security.uid, ticker: security.ticker, name: security.name, logoUrl: security.logoUrl }
    });
    manageHoldingsForm.newHolding.security = null;
    manageHoldingsForm.newHolding.shares = '';
    manageHoldingsForm.newHolding.averagePrice = '';
    securitySearch.reset();
};

const deleteHolding = (index: number): void => {
    manageHoldingsForm.holdings.splice(index, 1);
};

const securitySearch = useInertiaPlus({
    query: '',
    results: [] as SecuritySearchResult[],
    requestId: 0,
    processing: false,

    reset() {
        this.requestId += 1;
        this.query = '';
        this.results = [];
        this.processing = false;
    },

    selectSecurity(security: SecuritySearchResult) {
        manageHoldingsForm.newHolding.security = security;
        this.query = '';
        this.results = [];
    },

    async search() {
        this.requestId += 1;

        const requestId = this.requestId;
        const query = this.query.trim();

        if (!query) {
            this.results = [];
            this.processing = false;

            return;
        }

        this.processing = true;
        this.results = [];

        try {
            const response = await fetch(SecurityController.search({ query: { query } }).url);

            if (requestId !== this.requestId) {
                return;
            }

            if (!response.ok) {
                this.results = [];
                toast.error('Failed to search securities.');

                return;
            }

            const securities: SecuritySearchResult[] = await response.json();
            const securityUidsInsidePortfolio = new Set(manageHoldingsForm.holdings.map((holding) => holding.security.uid));

            this.results = securities.filter((security) => !securityUidsInsidePortfolio.has(security.uid));
        } catch {
            if (requestId === this.requestId) {
                this.results = [];
                toast.error('Failed to search securities.');
            }
        } finally {
            if (requestId === this.requestId) {
                this.processing = false;
            }
        }
    }
});
// endregion
</script>

<template>

    <Card class="pb-0">
        <CardHeader>
            <CardTitle>
                <span>Holdings</span>

                <Badge variant="secondary" size="sm">{{ props.holdings.items.length }}</Badge>
            </CardTitle>

            <CardAction class="flex items-center gap-2">

                <!-- Manage -->
                <Button v-if="portfolio.mode === 'simple'" type="button" variant="outline" @click="showManageHoldingsForm()" size="default">
                    <Pencil />
                    Manage
                </Button>

                <!-- Import -->
                <Button v-if="portfolio.mode === 'advanced'" type="button" variant="outline" @click="importPortfolioForm.show()" size="default">
                    <Upload />
                    Import
                </Button>
            </CardAction>
        </CardHeader>

        <CardContent class="px-0">
            <Table class="min-w-max border-t border-border">
                <TableHeader>
                    <TableRow class="hover:bg-transparent">

                        <!-- % -->
                        <TableHead class="w-1" sortable :sorted="holdingSorting.sortBy === 'percentageOfPortfolio'" :aria-sort="holdingSorting.ariaSort('percentageOfPortfolio')"
                                   @click="holdingSorting.sort('percentageOfPortfolio')">
                            <button type="button" class="border-0 bg-transparent p-0 font-inherit text-inherit">%</button>
                        </TableHead>

                        <!-- Security -->
                        <TableHead class="min-w-1" sortable :sorted="holdingSorting.sortBy === 'security.ticker'" :aria-sort="holdingSorting.ariaSort('security.ticker')"
                                   @click="holdingSorting.sort('security.ticker')">
                            <button type="button" class="border-0 bg-transparent p-0 font-inherit text-inherit">Security</button>
                        </TableHead>

                        <!-- Security Name -->
                        <TableHead class="min-w-1">
                            <span class="sr-only">Security Name</span>
                        </TableHead>

                        <!-- Shares -->
                        <TableHead class="min-w-24 text-right" sortable :sorted="holdingSorting.sortBy === 'currentSharesOwned'" :aria-sort="holdingSorting.ariaSort('currentSharesOwned')"
                                   @click="holdingSorting.sort('currentSharesOwned')">
                            <button type="button" class="border-0 bg-transparent p-0 font-inherit text-inherit">Shares</button>
                        </TableHead>

                        <!-- Value -->
                        <TableHead class="min-w-32 text-right" sortable :sorted="holdingSorting.sortBy === 'currentMarketValue'" :aria-sort="holdingSorting.ariaSort('currentMarketValue')"
                                   @click="holdingSorting.sort('currentMarketValue')">
                            <button type="button" class="border-0 bg-transparent p-0 font-inherit text-inherit">Value</button>
                        </TableHead>

                        <!-- Yield · YoC -->
                        <TableHead class="min-w-24 text-right" sortable :sorted="holdingSorting.sortBy === 'currentDividendYield'" :aria-sort="holdingSorting.ariaSort('currentDividendYield')"
                                   @click="holdingSorting.sort('currentDividendYield')">
                            <button type="button" class="border-0 bg-transparent p-0 font-inherit text-inherit">Yield · YoC</button>
                        </TableHead>

                        <!-- Monthly -->
                        <TableHead class="min-w-32 text-right" sortable :sorted="holdingSorting.sortBy === 'currentMonthlyIncome'" :aria-sort="holdingSorting.ariaSort('currentMonthlyIncome')"
                                   @click="holdingSorting.sort('currentMonthlyIncome')">
                            <button type="button" class="border-0 bg-transparent p-0 font-inherit text-inherit">Monthly</button>
                        </TableHead>

                        <!-- Annual -->
                        <TableHead class="min-w-32 text-right" sortable :sorted="holdingSorting.sortBy === 'currentAnnualIncome'" :aria-sort="holdingSorting.ariaSort('currentAnnualIncome')"
                                   @click="holdingSorting.sort('currentAnnualIncome')">
                            <button type="button" class="border-0 bg-transparent p-0 font-inherit text-inherit">Annual</button>
                        </TableHead>
                    </TableRow>
                </TableHeader>

                <TableBody>
                    <TableRow v-for="holding in props.holdings.items" :key="holding.security.uid">

                        <!-- % -->
                        <TableCell :sorted="holdingSorting.sortBy === 'percentageOfPortfolio'" class="font-mono text-foreground-muted w-1">
                            {{ holding.percentageOfPortfolioFormatted ?? '—' }}
                        </TableCell>

                        <!-- Security -->
                        <TableCell :sorted="holdingSorting.sortBy === 'security.ticker'" class="min-w-1 pr-0">
                            <SecurityAvatar :src="holding.security.logoUrl ?? undefined" :ticker="holding.security.ticker" />
                        </TableCell>

                        <!-- Security Name -->
                        <TableCell class="pl-0">
                            <span class="text-foreground-muted">{{ holding.security.name }}</span>
                        </TableCell>

                        <!-- Shares -->
                        <TableCell :sorted="holdingSorting.sortBy === 'currentSharesOwned'" class="text-right font-mono">
                            {{ holding.currentSharesOwnedFormatted ?? '—' }}
                        </TableCell>

                        <!-- Value -->
                        <TableCell :sorted="holdingSorting.sortBy === 'currentMarketValue'" class="text-right font-mono">
                            <p>{{ holding.currentMarketValueFormatted ?? '—' }}</p>
                            <Caption v-if="holding.secondaryCurrency?.currentMarketValueFormatted" class="justify-end">{{ holding.secondaryCurrency.currentMarketValueFormatted }}</Caption>
                        </TableCell>

                        <!-- Yield · YoC -->
                        <TableCell :sorted="holdingSorting.sortBy === 'currentDividendYield'" class="text-right font-mono">
                            <p class="font-mono">{{ holding.currentDividendYieldFormatted ?? '—' }}</p>
                            <Caption class="justify-end">{{ holding.currentYieldOnCostFormatted ?? '—' }}</Caption>
                        </TableCell>

                        <!-- Monthly -->
                        <TableCell :sorted="holdingSorting.sortBy === 'currentMonthlyIncome'" class="text-right font-mono">
                            <p>{{ holding.currentMonthlyIncomeFormatted ?? '—' }}</p>
                            <Caption v-if="holding.secondaryCurrency?.currentMonthlyIncomeFormatted" class="justify-end">{{ holding.secondaryCurrency.currentMonthlyIncomeFormatted }}</Caption>
                        </TableCell>

                        <!-- Annual -->
                        <TableCell :sorted="holdingSorting.sortBy === 'currentAnnualIncome'" class="text-right font-mono">
                            <p>{{ holding.currentAnnualIncomeFormatted ?? '—' }}</p>
                            <Caption v-if="holding.secondaryCurrency?.currentAnnualIncomeFormatted" class="justify-end">{{ holding.secondaryCurrency.currentAnnualIncomeFormatted }}</Caption>
                        </TableCell>
                    </TableRow>

                    <!-- No holdings yet -->
                    <TableEmpty v-if="!props.holdings.items.length" :colspan="8">
                        <Empty>
                            <EmptyHeader>
                                <EmptyTitle>No holdings yet</EmptyTitle>
                                <EmptyDescription>Add a transaction or import holdings to populate this portfolio.</EmptyDescription>
                            </EmptyHeader>
                        </Empty>
                    </TableEmpty>

                    <TableRow>

                        <TableCell>
                            <Caption>TOTAL</Caption>
                        </TableCell>

                        <TableCell colspan="3">
                            <Caption>{{ props.holdings.items.length }} HOLDINGS</Caption>
                        </TableCell>

                        <TableCell class="text-right font-mono font-bold">
                            <p>{{ props.holdings.totals.totalCurrentMarketValueFormatted ?? '—' }}</p>
                            <Caption v-if="props.holdings.totals.secondaryCurrency?.totalCurrentMarketValueFormatted" class="justify-end">
                                {{ props.holdings.totals.secondaryCurrency.totalCurrentMarketValueFormatted }}
                            </Caption>
                        </TableCell>

                        <TableCell class="text-right font-mono font-bold">
                            <p>{{ props.holdings.totals.totalCurrentDividendYieldFormatted ?? '—' }}</p>
                            <Caption v-if="props.holdings.totals?.averageCurrentYieldOnCostFormatted" class="justify-end">{{ props.holdings.totals.averageCurrentYieldOnCostFormatted }}</Caption>
                        </TableCell>

                        <TableCell class="text-right font-mono font-bold">
                            <p>{{ props.holdings.totals.totalCurrentMonthlyIncomeFormatted ?? '—' }}</p>
                            <Caption v-if="props.holdings.totals.secondaryCurrency?.totalCurrentMonthlyIncomeFormatted" class="justify-end">
                                {{ props.holdings.totals.secondaryCurrency.totalCurrentMonthlyIncomeFormatted }}
                            </Caption>
                        </TableCell>

                        <TableCell class="text-right font-mono font-bold">
                            <p>{{ props.holdings.totals.totalCurrentAnnualIncomeFormatted ?? '—' }}</p>
                            <Caption v-if="props.holdings.totals.secondaryCurrency?.totalCurrentAnnualIncomeFormatted" class="justify-end">
                                {{ props.holdings.totals.secondaryCurrency.totalCurrentAnnualIncomeFormatted }}
                            </Caption>
                        </TableCell>
                    </TableRow>
                </TableBody>
            </Table>
        </CardContent>
    </Card>

    <!-- Import Portfolio Dialog -->
    <Dialog :open="importPortfolioForm.isOpen" :processing="importPortfolioForm.processing" :dismissible="!importPortfolioForm.processing" @update:open="importPortfolioForm.setOpen">
        <DialogContent class="sm:max-w-lg">
            <DialogHeader>
                <DialogTitle>Import portfolio</DialogTitle>
                <DialogDescription>{{ importPortfolioForm.file ? 'Confirm the portfolio file you want to import.' : 'Select the brokerage that exported your portfolio CSV.' }}</DialogDescription>
            </DialogHeader>

            <Form>
                <input ref="csvFileInputElement" type="file" class="hidden" accept=".csv,text/csv" :disabled="importPortfolioForm.processing" @change="handlePortfolioFileUpload" />

                <div v-if="!importPortfolioForm.file" key="brokerages" class="space-y-4">
                    <div class="grid grid-cols-3 gap-4 sm:grid-cols-5">

                        <Button type="button" v-for="brokerage in brokerages" :key="brokerage.id" variant="ghost" size="icon-lg" :disabled="importPortfolioForm.processing"
                                @click="selectBrokerage(brokerage.id)"
                                class="aspect-square h-auto!">
                            <Avatar class="rounded-sm size-12 sm:size-14 shrink-0">
                                <AvatarImage :src="brokerage.logoUrl" :alt="brokerage.name" />
                                <AvatarFallback class="font-bold text-foreground-muted text-2xs tracking-tighter">{{ brokerage.name }}</AvatarFallback>
                            </Avatar>
                        </Button>
                    </div>

                    <!-- This is a destructive action -->
                    <Alert variant="destructive">
                        <AlertTitle class="text-center">This is a destructive action</AlertTitle>

                        <AlertDescription class="text-center">
                            <p>Importing a file will replace your current portfolio.</p>
                            <p>Any manual edits, including custom transactions or cash movements, will also be deleted.</p>
                        </AlertDescription>
                    </Alert>
                </div>

                <Alert v-else key="confirmation" variant="secondary">
                    <AlertTitle>{{ importPortfolioForm.file.name }}</AlertTitle>

                    <AlertDescription>
                        <p>Import this file and replace the holdings currently in this portfolio?</p>
                    </AlertDescription>
                </Alert>
            </Form>

            <DialogFooter>

                <!-- Cancel -->
                <DialogClose as-child>
                    <Button type="button" variant="outline" :disabled="importPortfolioForm.processing" size="default">Cancel</Button>
                </DialogClose>

                <!-- Import Portfolio -->
                <Button v-if="importPortfolioForm.file" type="button" :loading="importPortfolioForm.processing" :disabled="importPortfolioForm.processing" @click="importPortfolioForm.handleSubmit()"
                        size="default" variant="primary">
                    <Upload />
                    Import Portfolio
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>

    <!-- Manage Holdings Dialog -->
    <Dialog :open="manageHoldingsForm.isOpen" :processing="manageHoldingsForm.processing" :dismissible="!manageHoldingsForm.processing" @update:open="manageHoldingsForm.setOpen">
        <DialogContent class="sm:max-w-4xl">
            <DialogHeader>
                <DialogTitle>Manage holdings</DialogTitle>
                <DialogDescription>Update share counts, remove holdings, or add another security.</DialogDescription>
            </DialogHeader>

            <Card class="gap-0 overflow-hidden py-0 shadow-none">
                <Table class="min-w-max">
                    <TableHeader>
                        <TableRow class="hover:bg-transparent">

                            <!-- Security -->
                            <TableHead class="min-w-64">
                                Security
                            </TableHead>

                            <!-- Shares -->
                            <TableHead class="w-32 text-right">
                                Shares
                            </TableHead>

                            <!-- Average Price -->
                            <TableHead class="w-32 text-right">
                                Average Price
                            </TableHead>

                            <!-- Actions -->
                            <TableHead class="w-12">
                                <span class="sr-only">Actions</span>
                            </TableHead>
                        </TableRow>
                    </TableHeader>

                    <TableBody>
                        <TableRow v-for="(holding, index) in manageHoldingsForm.holdings" :key="holding.security.uid" class="hover:bg-none!">

                            <!-- Security -->
                            <TableCell>
                                <SecurityAvatar :src="holding.security.logoUrl ?? undefined" :ticker="holding.security.ticker" :name="holding.security.name" />
                            </TableCell>

                            <!-- Shares -->
                            <TableCell>
                                <Field :data-invalid="Boolean(holdingError(index, 'shares'))">
                                    <FieldLabel :for="`holding-shares-${holding.security.uid}`" class="sr-only">{{ holding.security.ticker }} shares</FieldLabel>
                                    <FieldContent>
                                        <Input :id="`holding-shares-${holding.security.uid}`" v-model="holding.currentSharesOwned" type="number" min="0" class="font-mono"
                                               :disabled="manageHoldingsForm.processing" :error="holdingError(index, 'shares')" :aria-invalid="Boolean(holdingError(index, 'shares'))" />
                                    </FieldContent>
                                </Field>
                            </TableCell>

                            <!-- Average Price -->
                            <TableCell>
                                <Field :data-invalid="Boolean(holdingError(index, 'averagePrice'))">
                                    <FieldLabel :for="`holding-average-price-${holding.security.uid}`" class="sr-only">{{ holding.security.ticker }} average price</FieldLabel>
                                    <FieldContent>
                                        <Input :id="`holding-average-price-${holding.security.uid}`" v-model="holding.currentAveragePrice" type="number" min="0" step="0.01" class="font-mono"
                                               :disabled="manageHoldingsForm.processing" :error="holdingError(index, 'averagePrice')" :aria-invalid="Boolean(holdingError(index, 'averagePrice'))" />
                                    </FieldContent>
                                </Field>
                            </TableCell>

                            <!-- Actions -->
                            <TableCell class="text-right">
                                <Button type="button" variant="ghost" size="icon" :disabled="manageHoldingsForm.processing" :aria-label="`Remove ${holding.security.ticker}`"
                                        @click="deleteHolding(index)">
                                    <Trash2 />
                                </Button>
                            </TableCell>
                        </TableRow>

                        <!-- No holdings -->
                        <TableEmpty v-if="!manageHoldingsForm.holdings.length" :colspan="4">
                            <Empty>
                                <EmptyHeader>
                                    <EmptyTitle>No holdings</EmptyTitle>
                                    <EmptyDescription>Add a security below.</EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        </TableEmpty>
                    </TableBody>
                </Table>
            </Card>

            <Card>
                <CardContent>

                    <Form class="grid sm:grid-cols-[1fr_10rem_10rem_auto]">

                        <!-- Security -->
                        <Field :data-invalid="false">
                            <FieldLabel for="manage-security-search">Security</FieldLabel>
                            <FieldContent>
                                <Combobox :reset-search-term-on-select="false" :ignore-filter="true" open-on-click>
                                    <ComboboxAnchor class="w-full">
                                        <ComboboxTrigger class="w-full" :disabled="manageHoldingsForm.processing">
                                            <span class="truncate text-foreground-muted">{{ manageHoldingsForm.newHolding.security?.ticker ?? 'Select a security' }}</span>
                                            <ChevronDown />
                                        </ComboboxTrigger>
                                    </ComboboxAnchor>

                                    <ComboboxList class="max-w-72">
                                        <ComboboxInput id="manage-security-search" v-model="securitySearch.query" placeholder="Search by ticker or company..." :disabled="manageHoldingsForm.processing"
                                                       @update:model-value="securitySearch.search" />

                                        <ComboboxViewport>
                                            <ComboboxEmpty>{{ !securitySearch.query.trim() ? 'Search for a security.' : securitySearch.processing ? 'Searching…' : 'No securities found.' }}
                                            </ComboboxEmpty>

                                            <ComboboxGroup v-if="securitySearch.results.length" heading="Securities">
                                                <ComboboxItem v-for="security in securitySearch.results" :key="security.uid" :value="security.uid" class="w-full"
                                                              @select="securitySearch.selectSecurity(security)">
                                                    <SecurityAvatar :src="security.logoUrl ?? undefined" :ticker="security.ticker" :name="security.name" />
                                                </ComboboxItem>
                                            </ComboboxGroup>
                                        </ComboboxViewport>
                                    </ComboboxList>
                                </Combobox>
                            </FieldContent>
                        </Field>

                        <!-- Shares -->
                        <Field :data-invalid="false">
                            <FieldLabel for="manage-holding-shares">Shares</FieldLabel>
                            <FieldContent>
                                <Input id="manage-holding-shares" v-model="manageHoldingsForm.newHolding.shares" type="number" min="0" placeholder="Shares" :disabled="manageHoldingsForm.processing"
                                       :aria-invalid="false" />
                            </FieldContent>
                        </Field>

                        <!-- Average price -->
                        <Field :data-invalid="false">
                            <FieldLabel for="manage-holding-price">Average price</FieldLabel>
                            <FieldContent>
                                <Input id="manage-holding-price" v-model="manageHoldingsForm.newHolding.averagePrice" type="number" min="0" step="0.01" placeholder="Avg. price"
                                       :disabled="manageHoldingsForm.processing" :aria-invalid="false" />
                            </FieldContent>
                        </Field>

                        <!-- Add -->
                        <Button type="button" class="w-full self-end sm:w-auto" :disabled="manageHoldingsForm.processing" @click="storeHolding()" size="default" variant="primary">
                            <Plus />
                            Add
                        </Button>
                    </Form>
                </CardContent>
            </Card>

            <DialogFooter>

                <!-- Close -->
                <DialogClose as-child>
                    <Button type="button" variant="outline" :disabled="manageHoldingsForm.processing" size="default">Close</Button>
                </DialogClose>

                <!-- Save -->
                <Button type="button" :loading="manageHoldingsForm.processing" :disabled="!manageHoldingsForm.isDirty || manageHoldingsForm.processing" @click="manageHoldingsForm.handleSubmit()"
                        size="default" variant="primary">
                    Save
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>
