<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
import { ArrowRight, BarChart3, CalendarDays, Check, Layers3, Sparkles, TrendingUp } from '@lucide/vue';
import { Badge } from 'escore-packages/ui/badge';
import { Button } from 'escore-packages/ui/button';
import { Card, CardTitle } from 'escore-packages/ui/card';
import { index, login, register } from '@/routes';

// region --- Component Logic --------------------------------------------------------------------------------------------------------------
const features = [
  {
    icon: BarChart3,
    label: 'Income clarity',
    title: 'Know what your portfolio pays you.',
    description: 'See monthly income, year-to-date progress, your next payment, and a twelve-month projection in one calm dashboard.'
  },
  {
    icon: Layers3,
    label: 'Portfolio detail',
    title: 'Follow the full dividend story.',
    description: 'Move from holdings to transactions, received income, upcoming dividends, and portfolio insights without losing context.'
  },
  {
    icon: CalendarDays,
    label: 'Calendar',
    title: 'Stay ahead of every important date.',
    description: 'Bring ex-dividend dates, payment dates, payout frequency, and the stocks you are watching into one useful timeline.'
  }
];

const pricingPlans = [
  {
    name: 'Free',
    price: '$0',
    cadence: 'forever',
    description: 'A focused starting point for tracking your dividend income.',
    features: ['Core income dashboard', '1 portfolio', 'Dividend calendar'],
    featured: false,
    badge: null
  },
  {
    name: 'Yearly',
    price: '$49',
    cadence: 'per year',
    description: 'More room for investors managing several strategies.',
    features: ['Everything in Free', 'Multiple portfolios', 'Portfolio comparisons'],
    featured: true,
    badge: 'Most flexible'
  },
  {
    name: 'Lifetime',
    price: '$149',
    cadence: 'one time',
    description: 'Premium access without adding another annual renewal.',
    features: ['Everything in Yearly', 'One-time payment', 'Lifetime premium access', 'No yearly renewal'],
    featured: false,
    badge: null
  }
];

const projectedIncome = [
  { month: 'Aug', height: 'h-8' },
  { month: 'Sep', height: 'h-12' },
  { month: 'Oct', height: 'h-10' },
  { month: 'Nov', height: 'h-16' },
  { month: 'Dec', height: 'h-14' },
  { month: 'Jan', height: 'h-20' },
  { month: 'Feb', height: 'h-16' },
  { month: 'Mar', height: 'h-24' }
];
// endregion
</script>

<template>
  <div class="relative min-h-svh overflow-x-clip bg-background text-foreground">
    <Head title="Dividend income, in focus">
      <meta name="description" content="Track dividend income, portfolios, and upcoming payments with Stelladend." />
    </Head>

    <div class="pointer-events-none absolute inset-x-0 top-0 h-svh overflow-hidden" aria-hidden="true">
      <div class="absolute -top-64 -left-48 size-[38rem] rounded-full bg-primary/8 blur-3xl"></div>
      <div class="absolute top-40 -right-72 size-[42rem] rounded-full bg-secondary/30 blur-3xl"></div>
      <div
        class="absolute inset-0 bg-[linear-gradient(to_right,var(--border-border-faint)_1px,transparent_1px),linear-gradient(to_bottom,var(--border-border-faint)_1px,transparent_1px)] bg-[size:64px_64px] opacity-20"
      ></div>
    </div>

    <header class="sticky top-0 z-sticky border-b border-border-faint bg-background/80 backdrop-blur-xl">
      <nav class="mx-auto flex h-16 max-w-9xl items-center justify-between gap-4 px-5 sm:px-8" aria-label="Primary navigation">
        <Link
          :href="index()"
          class="group flex items-center gap-2.5 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-label="Stelladend home"
        >
                    <span
                      class="grid size-9 place-items-center rounded-xl border border-primary/20 bg-primary/10 text-primary shadow-raised transition-colors group-hover:bg-primary/15"
                    >
                        <Sparkles class="size-4" />
                    </span>
          <span class="text-sm font-semibold tracking-[0.18em]">STELLADEND</span>
        </Link>

        <div class="hidden items-center gap-7 text-sm text-foreground-muted sm:flex">
          <button
            type="button"
            @click="document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })"
            class="rounded-sm transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            Features
          </button>
          <button
            type="button"
            @click="document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' })"
            class="rounded-sm transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            Pricing
          </button>
        </div>

        <div class="flex items-center gap-2">

          <!-- Log in -->
          <Button type="button" as-child variant="ghost" class="rounded-full px-3" size="default">
            <Link :href="login()">Log in</Link>
          </Button>

          <!-- Create account -->
          <Button type="button" as-child class="hidden rounded-full px-4 md:inline-flex" size="default" variant="primary">
            <Link :href="register()">Create account</Link>
          </Button>
        </div>
      </nav>
    </header>

    <main class="relative">
      <section
        class="mx-auto grid min-h-[calc(100svh-4rem)] max-w-9xl items-center gap-12 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-2 lg:gap-16"
      >
        <div class="max-w-2xl">
          <p class="mb-6 flex items-center gap-2 text-xs font-semibold tracking-[0.2em] text-primary uppercase">
            <TrendingUp class="size-3.5" />
            Dividend tracking, brought into focus
          </p>
          <h1 class="text-5xl leading-[0.98] font-semibold tracking-[-0.055em] text-balance sm:text-6xl lg:text-7xl">
            Your dividend income, finally clear.
          </h1>
          <p class="mt-6 max-w-xl text-base leading-7 text-foreground-muted sm:text-lg sm:leading-8">
            Stelladend turns holdings, payments, and upcoming dates into one composed view—so you can understand what your portfolio is
            doing at a glance.
          </p>

          <div class="mt-8 flex flex-col gap-3 sm:flex-row">

            <!-- Start tracking free -->
            <Button type="button" as-child size="lg" class="group h-11 rounded-full px-5" variant="primary">
              <Link :href="register()">
                Start tracking free
                <ArrowRight class="transition-transform group-hover:translate-x-0.5" />
              </Link>
            </Button>

            <!-- I already have an account -->
            <Button type="button" as-child variant="outline" size="lg" class="h-11 rounded-full px-5">
              <Link :href="login()">I already have an account</Link>
            </Button>
          </div>

          <div class="mt-10 grid max-w-lg grid-cols-3 gap-5 border-t border-border-faint pt-6">
            <div>
              <p class="font-mono text-sm font-semibold text-foreground">12 months</p>
              <p class="mt-1 text-xs leading-5 text-foreground-subtle">Projected income</p>
            </div>
            <div>
              <p class="font-mono text-sm font-semibold text-foreground">One view</p>
              <p class="mt-1 text-xs leading-5 text-foreground-subtle">Payments & dates</p>
            </div>
            <div>
              <p class="font-mono text-sm font-semibold text-foreground">$0</p>
              <p class="mt-1 text-xs leading-5 text-foreground-subtle">Free to begin</p>
            </div>
          </div>
        </div>

        <div class="relative mx-auto w-full max-w-2xl lg:max-w-none">
          <div class="absolute -inset-8 rounded-full bg-primary/8 blur-3xl" aria-hidden="true"></div>
          <div class="relative overflow-hidden rounded-3xl border border-border bg-surface/90 p-3 shadow-surface backdrop-blur-xl sm:p-4">
            <div class="rounded-2xl border border-border-faint bg-background/70 p-4 sm:p-5">
              <div class="flex items-center justify-between gap-4 border-b border-border-faint pb-4">
                <div>
                  <p class="text-xs font-semibold tracking-[0.16em] text-foreground-subtle uppercase">Income overview</p>
                  <p class="mt-1 text-sm font-medium">Current portfolio</p>
                </div>
                <span
                  class="rounded-full border border-success/20 bg-success/10 px-2.5 py-1 text-xs font-medium text-success-foreground"
                >+8.4%</span
                >
              </div>

              <div class="mt-5 grid gap-4 sm:grid-cols-[1.5fr_1fr]">
                <div class="rounded-xl border border-border-faint bg-surface p-4 sm:p-5">
                  <p class="text-xs text-foreground-muted">Projected annual income</p>
                  <p class="mt-2 font-mono text-3xl font-semibold tracking-tight">$3,287.43</p>
                  <div class="mt-7 flex h-28 items-end gap-2" aria-label="Projected monthly dividend income chart">
                    <div
                      v-for="bar in projectedIncome"
                      :key="bar.month"
                      class="flex flex-1 flex-col items-center justify-end gap-2"
                    >
                      <span class="w-full rounded-sm bg-primary/70" :class="bar.height"></span>
                      <span class="hidden text-[10px] text-foreground-subtle sm:inline">{{ bar.month }}</span>
                    </div>
                  </div>
                </div>

                <div class="grid grid-cols-2 gap-3 sm:grid-cols-1">
                  <div class="rounded-xl border border-border-faint bg-surface p-4">
                    <div class="flex items-start justify-between gap-3">
                      <p class="text-xs leading-5 text-foreground-muted">Next payment</p>
                      <span class="mt-1 size-2 rounded-full bg-primary"></span>
                    </div>
                    <p class="mt-3 font-mono text-xl font-semibold">+$84.51</p>
                    <p class="mt-1 text-xs text-foreground-subtle">JEPI · O · MAIN</p>
                  </div>
                  <div class="rounded-xl border border-border-faint bg-surface p-4">
                    <p class="text-xs leading-5 text-foreground-muted">Monthly target</p>
                    <div class="mt-4 h-1.5 overflow-hidden rounded-full bg-surface-muted">
                      <div class="h-full w-2/3 rounded-full bg-primary"></div>
                    </div>
                    <div class="mt-3 flex justify-between gap-3 font-mono text-xs">
                      <span>$273.95</span>
                      <span class="text-foreground-subtle">$400</span>
                    </div>
                  </div>
                </div>
              </div>

              <div class="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
                <div class="rounded-lg border border-border-faint bg-surface px-3 py-3">
                  <p class="text-[10px] tracking-wide text-foreground-subtle uppercase">YTD income</p>
                  <p class="mt-1.5 font-mono text-xs font-semibold sm:text-sm">$1,872.40</p>
                </div>
                <div class="rounded-lg border border-border-faint bg-surface px-3 py-3">
                  <p class="text-[10px] tracking-wide text-foreground-subtle uppercase">This month</p>
                  <p class="mt-1.5 font-mono text-xs font-semibold sm:text-sm">$187.32</p>
                </div>
                <div class="rounded-lg border border-border-faint bg-surface px-3 py-3">
                  <p class="text-[10px] tracking-wide text-foreground-subtle uppercase">Avg. monthly</p>
                  <p class="mt-1.5 font-mono text-xs font-semibold sm:text-sm">$273.95</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="features" class="scroll-mt-16 border-y border-border-faint bg-surface/25">
        <div class="mx-auto max-w-9xl px-5 py-16 sm:px-8 sm:py-20">
          <div class="max-w-2xl">
            <p class="text-xs font-semibold tracking-[0.2em] text-primary uppercase">Built around your income</p>
            <h2 class="mt-4 text-3xl font-semibold tracking-[-0.035em] text-balance sm:text-4xl">
              Everything important, without the spreadsheet sprawl.
            </h2>
          </div>

          <div class="mt-10 grid gap-4 md:grid-cols-3">

            <!-- Feature Card -->
            <Card v-for="feature in features" :key="feature.title" class="gap-0 border-border-faint bg-surface/70 p-6 shadow-raised">
              <div class="grid size-10 place-items-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                <component :is="feature.icon" class="size-4.5" />
              </div>
              <p class="mt-6 text-xs font-semibold tracking-[0.16em] text-primary uppercase">{{ feature.label }}</p>
              <CardTitle class="mt-2 text-xl font-semibold tracking-[-0.02em]">{{ feature.title }}</CardTitle>
              <p class="mt-3 text-sm leading-6 text-foreground-muted">{{ feature.description }}</p>
            </Card>
          </div>
        </div>
      </section>

      <section id="pricing" class="scroll-mt-16">
        <div class="mx-auto max-w-9xl px-5 py-16 sm:px-8 sm:py-20">
          <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div class="max-w-2xl">
              <p class="text-xs font-semibold tracking-[0.2em] text-primary uppercase">Simple pricing</p>
              <h2 class="mt-4 text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">
                Begin free. Upgrade when your portfolio grows.
              </h2>
            </div>
            <p class="max-w-sm text-sm leading-6 text-foreground-muted">
              Every plan starts with the core tools for understanding your dividend income.
            </p>
          </div>

          <div class="mt-10 grid gap-4 lg:grid-cols-3">

            <!-- Plan -->
            <Card
              v-for="plan in pricingPlans"
              :key="plan.name"
              class="relative gap-0 p-6"
              :class="
                                plan.featured ? 'border-primary/40 bg-primary/5 shadow-surface' : 'border-border-faint bg-surface/60 shadow-raised'
                            "
            >

              <!-- Plan Badge -->
              <Badge v-if="plan.badge" class="absolute top-5 right-5" size="sm">{{ plan.badge }}</Badge>
              <p class="text-sm font-semibold">{{ plan.name }}</p>
              <div class="mt-5 flex items-end gap-2">
                <span class="font-mono text-4xl font-semibold tracking-tight">{{ plan.price }}</span>
                <span class="pb-1 text-sm text-foreground-subtle">{{ plan.cadence }}</span>
              </div>
              <p class="mt-4 min-h-12 text-sm leading-6 text-foreground-muted">{{ plan.description }}</p>

              <ul class="mt-6 flex flex-col gap-3 border-t border-border-faint pt-6">
                <li v-for="item in plan.features" :key="item" class="flex items-center gap-2.5 text-sm text-foreground-muted">
                                    <span class="grid size-5 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                                        <Check class="size-3" />
                                    </span>
                  {{ item }}
                </li>
              </ul>

              <!-- Choose -->
              <Button type="button" as-child :variant="plan.featured ? 'primary' : 'outline'" class="mt-7 w-full rounded-full" size="default">
                <Link :href="register()">Choose {{ plan.name }}</Link>
              </Button>
            </Card>
          </div>
        </div>
      </section>

      <section class="px-5 pb-16 sm:px-8 sm:pb-20">
        <div
          class="mx-auto max-w-9xl overflow-hidden rounded-3xl border border-primary/20 bg-primary/8 px-6 py-10 shadow-surface sm:px-10 sm:py-12"
        >
          <div class="flex flex-col gap-7 lg:flex-row lg:items-center lg:justify-between">
            <div class="max-w-2xl">
              <p class="text-xs font-semibold tracking-[0.2em] text-primary uppercase">Your income deserves a clearer view</p>
              <h2 class="mt-3 text-3xl font-semibold tracking-[-0.035em]">See what is paying you—and what comes next.</h2>
            </div>
            <div class="flex flex-col gap-3 sm:flex-row">

              <!-- Create your account -->
              <Button type="button" as-child size="lg" class="group h-11 rounded-full px-5" variant="primary">
                <Link :href="register()">
                  Create your account
                  <ArrowRight class="transition-transform group-hover:translate-x-0.5" />
                </Link>
              </Button>

              <!-- Log in -->
              <Button type="button" as-child variant="outline" size="lg" class="h-11 rounded-full px-5">
                <Link :href="login()">Log in</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </main>

    <footer class="relative border-t border-border-faint">
      <div
        class="mx-auto flex max-w-9xl flex-col gap-3 px-5 py-7 text-xs text-foreground-subtle sm:flex-row sm:items-center sm:justify-between sm:px-8"
      >
        <p>© 2026 Stelladend. Dividend income, in focus.</p>
        <p>Financial tracking software—not investment advice.</p>
      </div>
    </footer>
  </div>
</template>
