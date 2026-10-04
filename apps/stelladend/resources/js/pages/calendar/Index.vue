<script setup lang="ts">
import { toastFirstValidationError, useInertiaPlus, useInertiaPlusForm } from 'escore-packages/inertia-plus';
import { Head, router } from '@inertiajs/vue3';
import { ChevronLeft, ChevronRight, Filter, RotateCcw } from '@lucide/vue';
import { Badge } from 'escore-packages/ui/badge';
import { Button } from 'escore-packages/ui/button';
import { ButtonGroup } from 'escore-packages/ui/button-group';
import { Card } from 'escore-packages/ui/card';
import { Combobox, ComboboxAnchor, ComboboxInput, ComboboxItem, ComboboxList, ComboboxTrigger, ComboboxViewport } from 'escore-packages/ui/combobox';
import { Empty, EmptyHeader, EmptyTitle } from 'escore-packages/ui/empty';
import { Field, FieldLabel, FieldLegend, FieldSet } from 'escore-packages/ui/field';
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from 'escore-packages/ui/popover';
import { Page, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingActions, PageSectionHeadingTitle } from 'escore-packages/ui/page';
import { Separator } from 'escore-packages/ui/separator';
import { Switch } from 'escore-packages/ui/switch';
import { Tooltip, TooltipContent, TooltipTrigger } from 'escore-packages/ui/tooltip';
import { Caption } from 'escore-packages/ui/caption';
import { today } from '@/lib/utils';
import * as CalendarController from '@/actions/App/Http/Controllers/CalendarController';
import { SecurityAvatar } from '@/components/app/SecurityAvatar';
import type { CalendarPageProps, CalendarPeriod } from '@/types';

const props = defineProps<CalendarPageProps>();

// region --- Calendar ---------------------------------------------------------------------------------------------------------------------
const calendar = useInertiaPlus({
  today: today(),
  weekdays: ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'],
  selectedPeriod: props.selectedPeriod,

  get currentPeriod() {
    return props.periods.find((period) => period.isCurrentPeriod);
  },

  get selectedPeriodIndex() {
    return props.periods.findIndex((period) => period.period === this.selectedPeriod.period);
  },

  get isCurrentPeriodSelected() {
    return this.selectedPeriod.period === this.currentPeriod?.period;
  },

  get canGoToPreviousPeriod() {
    return this.selectedPeriodIndex < props.periods.length - 1;
  },

  get canGoToNextPeriod() {
    return this.selectedPeriodIndex > 0;
  },

  selectPeriod(periodValue: unknown) {
    if (typeof periodValue !== 'string' || periodValue === this.selectedPeriod.period) {
      return;
    }

    const period = props.periods.find((item) => item.period === periodValue);

    if (period) {
      this.updateSelectedPeriod(period);
    }
  },

  updateSelectedPeriod(period: CalendarPeriod) {
    router.get(CalendarController.index().url,
      {
        period: period.period
      },
      {
        preserveScroll: true,
        preserveState: false
      }
    );
  },

  goToCurrentPeriod() {
    if (this.currentPeriod && !this.isCurrentPeriodSelected) {
      this.updateSelectedPeriod(this.currentPeriod);
    }
  },

  goToPreviousPeriod() {
    if (!this.canGoToPreviousPeriod) {
      return;
    }

    this.updateSelectedPeriod(props.periods[this.selectedPeriodIndex + 1]);
  },

  goToNextPeriod() {
    if (!this.canGoToNextPeriod) {
      return;
    }

    this.updateSelectedPeriod(props.periods[this.selectedPeriodIndex - 1]);
  },

  isToday(date: string) {
    return date === this.today;
  },

  isPast(date: string) {
    return date < this.today;
  },

  isWeekend(index: number) {
    return index % 7 === 0 || index % 7 === 6;
  }
});

const togglePortfolioInclusionForm = useInertiaPlusForm({ openable: false, minimumLoading: false }, {
  portfolioUid: '',

  handleSubmit(portfolioUid: string) {
    if (this.processing) return;

    this.portfolioUid = portfolioUid;

    this.submit();
  },

  submit() {
    this.patch(CalendarController.togglePortfolioInclusion().url, {
      preserveScroll: true,
      preserveState: true,
      onError: toastFirstValidationError
    });
  }
});

const togglePortfolioInclusion = (portfolioUid: string): void => {
  togglePortfolioInclusionForm.handleSubmit(portfolioUid);
};

// endregion

</script>

<template>
  <Head title="Calendar" />

  <Page>

    <!-- Calendar Page -->
    <PageSection>
      <PageSectionHeading>

        <PageSectionHeadingTitle id="calendar-grid-title">
          {{ calendar.selectedPeriod.month }} {{ calendar.selectedPeriod.year }}
        </PageSectionHeadingTitle>

        <PageSectionHeadingActions>

          <!-- Today -->
          <Button
            type="button"
            size="icon"
            variant="secondary"
            :disabled="calendar.isCurrentPeriodSelected"
            @click="calendar.goToCurrentPeriod()"
          >
            <RotateCcw />
            <span class="sr-only">Today</span>
          </Button>

          <!-- Sources -->
          <Popover>
            <PopoverTrigger as-child>
              <Button type="button" size="icon" variant="secondary">
                <Filter />
                <span class="sr-only">Sources</span>
              </Button>
            </PopoverTrigger>

            <PopoverContent align="end">

              <!-- Portfolios -->
              <FieldSet v-if="props.portfolios.length" class="gap-4">
                <FieldLegend>Portfolios</FieldLegend>

                <!-- Portfolio Inclusion Toggle -->
                <Field :data-invalid="false" v-for="portfolio in props.portfolios" :key="`portfolio-option-${portfolio.uid}`" orientation="horizontal">
                  <FieldLabel :for="`portfolio-option-${portfolio.uid}`" class="min-w-0 truncate font-normal">{{ portfolio.name }}</FieldLabel>
                  <Switch
                    :id="`portfolio-option-${portfolio.uid}`"
                    :disabled="togglePortfolioInclusionForm.processing"
                    :model-value="portfolio.isIncludedInCalendar"
                    @update:model-value="togglePortfolioInclusion(portfolio.uid)"
                  />
                </Field>
              </FieldSet>

              <!-- Separator -->
              <Separator v-if="props.portfolios.length" />

              <!-- No calendar sources available. -->
              <Empty v-if="!props.portfolios.length">
                <EmptyHeader>
                  <EmptyTitle>No calendar sources available.</EmptyTitle>
                </EmptyHeader>
              </Empty>
            </PopoverContent>
          </Popover>

          <!-- Period Selector -->
          <ButtonGroup>

            <!-- Previous Month -->
            <Button
              type="button"
              variant="secondary"
              size="icon"
              :disabled="!calendar.canGoToPreviousPeriod"
              @click="calendar.goToPreviousPeriod()"
            >
              <ChevronLeft />
              <span class="sr-only">Previous Month</span>
            </Button>

            <!-- Month Picker -->
            <Combobox :model-value="calendar.selectedPeriod.period" open-on-click @update:model-value="calendar.selectPeriod($event)">
              <ComboboxAnchor>
                <ComboboxTrigger as-child>
                  <Button
                    type="button"
                    variant="secondary"
                    size="default"
                    class="w-32 justify-center! rounded-none border-0! text-center"
                    :aria-label="`Select calendar period, currently ${calendar.selectedPeriod.month} ${calendar.selectedPeriod.year}`"
                  >
                    {{ calendar.selectedPeriod.month }} {{ calendar.selectedPeriod.year }}
                  </Button>
                </ComboboxTrigger>
              </ComboboxAnchor>

              <ComboboxList class="w-52 sm:w-40">
                <ComboboxInput :display-value="() => ''" placeholder="Search periods..." />
                <ComboboxViewport>
                  <ComboboxItem
                    v-for="period in props.periods"
                    :key="period.period"
                    :value="period.period"
                    :text-value="`${period.year} ${period.month}`"
                    class="whitespace-nowrap"
                  >
                    {{ period.year }} {{ period.month }}
                  </ComboboxItem>
                </ComboboxViewport>
              </ComboboxList>
            </Combobox>

            <!-- Next Month -->
            <Button
              type="button"
              variant="secondary"
              size="icon"
              :disabled="!calendar.canGoToNextPeriod"
              @click="calendar.goToNextPeriod()"
            >
              <ChevronRight />
              <span class="sr-only">Next Month</span>
            </Button>
          </ButtonGroup>
        </PageSectionHeadingActions>
      </PageSectionHeading>

      <PageSectionContent>

        <!-- Calendar -->
        <Card class="aspect-3/4 py-0 lg:aspect-video">
          <div class="flex min-h-0 flex-1 flex-col" role="table" aria-labelledby="calendar-grid-title">
            <div role="rowgroup" class="shrink-0 border-b border-border-faint">
              <div role="row" class="grid shrink-0 grid-cols-7">
                <div
                  v-for="weekday in calendar.weekdays"
                  :key="weekday"
                  role="columnheader"
                  class="border-border-faint h-control-height-lg flex items-center justify-center text-xs font-semibold tracking-widest text-foreground-subtle last:border-r-0"
                >
                  {{ weekday }}
                </div>
              </div>
            </div>

            <div role="rowgroup" class="grid min-h-0 flex-1 grid-rows-6">
              <div v-for="rowIndex in 6" :key="rowIndex" role="row" class="grid min-h-0 grid-cols-7">
                <div
                  v-for="(day, dayIndex) in props.days.slice((rowIndex - 1) * 7, rowIndex * 7)"
                  :key="day.date"
                  role="cell"
                  :aria-label="day.dateFormatted"
                  :class="[
                      'relative flex min-h-0 flex-col gap-2 overflow-hidden border-r border-b border-border-faint p-1 lg:p-3 overflow-y-auto scrollbar-none',
                      !day.isCurrentMonth || calendar.isWeekend((rowIndex - 1) * 7 + dayIndex)
                          ? 'calendar-invalid-pattern'
                          : '',
                  ]"
                >
                  <div class="flex justify-end absolute top-2 right-2 sm:top-3 sm:right-3">

                    <!-- TODAY -->
                    <Caption>
                      <time :datetime="day.date">
                        <span v-if="day.isToday" class="text-accent font-bold hidden sm:inline">TODAY!</span>
                        <span v-if="day.isToday" class="text-accent font-bold sm:hidden">{{ day.day }}</span>
                        <span v-if="!day.isToday" class="opacity-50">{{ day.day }}</span>
                      </time>
                    </Caption>
                  </div>

                  <div v-if="day.events.length" class="mt-6 space-y-1 flex flex-col items-center justify-center">

                    <!-- Number of Events (For Mobile) -->
                    <Badge variant="secondary" size="icon" :title="`${day.events.length} calendar events`" class="sm:hidden">
                      <span class="truncate">{{ day.events.length }}</span>
                    </Badge>

                    <!-- Event Previews (For Desktop) -->
                    <Badge
                      v-for="(event, eventIndex) in day.events"
                      :key="`${day.date}-desktop-${event.ticker}-${eventIndex}`"
                      variant="secondary"
                      class="w-full items-center justify-between font-bold hidden sm:flex"
                      :class="{ 'opacity-50': calendar.isPast(day.date) }"
                    >
                      <span>{{ event.ticker }}</span>
                      <span>
                        {{
                          event.type === 'pay'
                            ? event.currentSharesOwned > 0
                              ? `+${event.totalExpectedFormatted}`
                              : 'PAY'
                            : 'EX'
                        }}
                      </span>
                    </Badge>
                  </div>

                  <!-- Dividend Events -->
                  <Popover v-if="day.events.length">
                    <PopoverTrigger as-child>
                      <Button
                        type="button"
                        variant="ghost"
                        class="absolute inset-0 z-10 h-full w-full rounded-none border-transparent p-0 hover:bg-primary/3"
                       size="default">
                        <span class="sr-only">View Dividend Events for {{ day.dateFormatted }}</span>
                      </Button>
                    </PopoverTrigger>

                    <PopoverContent align="start" class="w-[calc(100vw-2rem)] max-w-96 gap-4">
                      <PopoverHeader>
                        <PopoverTitle tabindex="0">
                          {{ day.dateFormatted }}
                        </PopoverTitle>
                      </PopoverHeader>

                      <!-- Separator -->
                      <Separator />

                      <div class="space-y-4">
                        <template v-for="(event, eventIndex) in day.events" :key="`${day.date}-${event.ticker}-detail-${eventIndex}`">
                          <div class="flex items-start gap-4">

                            <!-- Security Avatar -->
                            <SecurityAvatar :ticker="event.ticker" :show-label="false" class="size-10" />

                            <div class="min-w-0 flex-1">
                              <div class="flex flex-wrap items-center gap-2">

                                <!-- Ticker -->
                                <p class="text-sm font-bold">{{ event.ticker }}</p>

                                <!-- Event Type -->
                                <Badge :variant="calendar.isPast(day.date) ? 'secondary' : 'primary'" size="sm">
                                  {{ event.type === 'ex' ? 'EX-DIV' : 'PAY DATE' }}
                                </Badge>

                                <!-- Pay In N Days -->
                                <Badge v-if="event.daysUntilPaymentDate" variant="primary" size="sm">
                                  PAY IN {{ event.daysUntilPaymentDate }}D
                                </Badge>
                              </div>

                              <p class="mt-1 font-mono text-xs text-foreground-muted">
                                {{ event.amountFormatted }}

                                <Tooltip v-if="event.currentSharesOwned > 0">
                                  <TooltipTrigger as-child>
                                    <button
                                      type="button"
                                      class="cursor-help underline decoration-dotted underline-offset-2 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                    >
                                      × {{ event.currentSharesOwnedFormatted }}
                                    </button>
                                  </TooltipTrigger>

                                  <TooltipContent side="top">
                                    Uses your current shares, not shares held on this date.
                                  </TooltipContent>
                                </Tooltip>
                              </p>
                            </div>

                            <!-- Total Expected -->
                            <div v-if="event.currentSharesOwned > 0" class="shrink-0 text-right font-mono space-y-1">

                              <!-- Total Expected (USD) -->
                              <p class="text-sm font-semibold">{{ event.totalExpectedFormatted }}</p>

                              <!-- Total Expected (Secondary Currency) -->
                              <p v-if="event.secondaryCurrency" class=" text-xs text-foreground-subtle">
                                {{ event.secondaryCurrency.totalExpectedFormatted }}
                              </p>
                            </div>
                          </div>

                          <!-- Separator -->
                          <Separator v-if="eventIndex < day.events.length - 1" />
                        </template>
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>
              </div>
            </div>
          </div>
        </Card>
      </PageSectionContent>
    </PageSection>
  </Page>
</template>
