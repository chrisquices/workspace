<script setup lang="ts">
import {RouterLink} from "vue-router"
import { ArrowRight, Braces, Clipboard, FileText, Image as ImageIcon, Inbox, Layers2, MousePointer2, Music, PanelTop, PencilLine, Rows3, Search, SquareCheck, SquareMousePointer, Upload } from "@lucide/vue"
import { Badge } from "workspace-packages/ui/badge"
import { buttonVariants } from "workspace-packages/ui/button"
import logoUrl from "../../../img/logo.png?url"

const componentCount = Object.keys(import.meta.glob("../components/*.vue")).length

const engines = [
  { name: "Canvas", path: "/engines/canvas", icon: PencilLine },
  { name: "Clipboard", path: "/engines/clipboard", icon: Clipboard },
  { name: "Draggable", path: "/engines/draggable", icon: MousePointer2 },
  { name: "Droppable", path: "/engines/droppable", icon: SquareMousePointer },
  { name: "Dropzone", path: "/engines/dropzone", icon: Inbox },
  { name: "Image Viewer", path: "/engines/image-viewer", icon: ImageIcon },
  { name: "Music Player", path: "/engines/music-player", icon: Music },
  { name: "PDF Viewer", path: "/engines/pdf", icon: FileText },
  { name: "Search", path: "/engines/search", icon: Search },
  { name: "Selection", path: "/engines/selection", icon: SquareCheck },
  { name: "Upload", path: "/engines/upload", icon: Upload },
  { name: "Video Player", path: "/engines/video-player", icon: PanelTop },
  { name: "Virtualize", path: "/engines/virtualize", icon: Rows3 },
]

const metrics = [
  { value: componentCount, label: "catalog components" },
  { value: engines.length, label: "focused engines" },
  { value: "One", label: "shared token language" },
]

const layers = [
  { number: "03", name: "Interface", detail: `${componentCount} components`, tone: "bg-info" },
  { number: "02", name: "Behavior", detail: `${engines.length} engines`, tone: "bg-success" },
  { number: "01", name: "Foundation", detail: "Shared tokens", tone: "bg-warning" },
]

const principles = [
  {
    icon: Layers2,
    title: "One visual language",
    description: "Shared tokens keep typography, surfaces, states, and spacing moving in the same direction.",
  },
  {
    icon: MousePointer2,
    title: "Useful behavior included",
    description: "From dialogs and calendars to drag-and-drop and media controls, the difficult parts are already considered.",
  },
  {
    icon: Braces,
    title: "Made to be changed",
    description: "Clear Vue components and focused engines offer a starting point, not a cage.",
  },
]

const featuredComponents = [
  { name: "Button", path: "/components/button" },
  { name: "Dialog", path: "/components/dialog" },
  { name: "Calendar", path: "/components/calendar" },
  { name: "Combobox", path: "/components/combobox" },
  { name: "Table", path: "/components/table" },
  { name: "Message", path: "/components/message" },
  { name: "Tree", path: "/components/tree" },
  { name: "Command Palette", path: "/components/command-palette" },
]

</script>

<template>
  <main class="landing-page mx-auto min-h-svh w-full max-w-6xl overflow-hidden px-4 py-4 font-sans sm:px-6 sm:py-6 lg:px-8 lg:py-8">
    <section class="hero-panel relative isolate overflow-hidden rounded-xl border border-border-faint bg-surface px-5 py-10 shadow-surface sm:px-10 sm:py-14 lg:px-14 lg:py-16">
      <div class="hero-grid pointer-events-none absolute inset-0 -z-10" />

      <div class="max-w-3xl">
        <div class="flex items-center gap-3">
          <img
            :src="logoUrl"
            alt=""
            width="56"
            height="56"
            class="size-14 shrink-0 object-contain" />
          <div class="min-w-0">
            <p class="truncate text-sm font-medium tracking-[-0.01em] text-foreground">Strata UI</p>

            <!-- Vue 3 -->
            <Badge variant="secondary" class="mt-1 font-mono uppercase tracking-[0.14em]">
              Vue 3
            </Badge>
          </div>
        </div>

        <h1 class="mt-7 max-w-3xl text-4xl font-medium leading-[0.98] tracking-[-0.045em] text-foreground sm:text-5xl md:text-6xl">
          A quieter foundation for thoughtful interfaces.
        </h1>

        <p class="mt-6 max-w-2xl text-base leading-7 text-foreground-muted sm:text-lg sm:leading-8">
          Strata is a growing set of Vue components and focused interaction engines. It gives everyday interface work a consistent starting point while leaving the final character to your product.
        </p>

        <div class="mt-8 flex flex-col gap-3 sm:flex-row">
          <RouterLink
            to="/components/button"
            :class="[
                'w-full sm:w-auto',
                buttonVariants({ variant: 'primary', size: 'lg' }),
            ]">
            Browse components
            <ArrowRight />
          </RouterLink>

          <RouterLink
            to="/engines/draggable"
            :class="[
                'w-full sm:w-auto',
                buttonVariants({ variant: 'outline', size: 'lg' }),
            ]">
            Explore engines
          </RouterLink>
        </div>
      </div>

      <div class="metrics-grid mt-12 border-y border-border-faint">
        <div v-for="metric in metrics" :key="metric.label" class="metric-cell py-4 sm:px-5 sm:py-5 first:sm:pl-0">
          <p class="font-mono text-lg font-medium tracking-[-0.02em] text-foreground">
            {{ metric.value }}
          </p>
          <p class="mt-0.5 text-xs text-foreground-muted">
            {{ metric.label }}
          </p>
        </div>
      </div>

      <div class="hero-details mt-10 gap-8 sm:mt-12 sm:gap-10">
        <div class="flex min-w-0 flex-col justify-center">
          <p class="font-mono text-xs uppercase tracking-[0.14em] text-foreground-subtle">
            A small system, built in layers
          </p>
          <h2 class="mt-3 max-w-md text-2xl font-medium tracking-[-0.03em] text-foreground sm:text-3xl">
            Structure where it helps. Freedom where it matters.
          </h2>
          <p class="mt-4 max-w-lg text-sm leading-6 text-foreground-muted">
            The foundation, interface, and behavior stay distinct. Use the whole system or begin with the one piece your product needs today.
          </p>
        </div>

        <div class="strata-stage rounded-xl border border-border bg-background/70 p-4 sm:p-5">
          <div class="mb-5 flex items-center justify-between gap-4">
            <div>
              <p class="text-sm font-medium text-foreground">System map</p>
              <p class="mt-0.5 text-xs text-foreground-muted">Three parts, one quiet rhythm</p>
            </div>
            <span class="size-2 rounded-full bg-success shadow-[0_0_0_4px_color-mix(in_oklab,var(--success)_16%,transparent)]" />
          </div>

          <div class="space-y-2.5 overflow-hidden pr-4 sm:pr-7">
            <div
              v-for="(layer, index) in layers"
              :key="layer.name"
              class="strata-layer flex min-w-0 items-center gap-3 rounded-lg border border-border bg-surface px-3.5 py-3 shadow-raised"
              :style="{ marginLeft: `${index * 0.75}rem` }">
              <span :class="[
                  'size-2 shrink-0 rounded-full',
                  layer.tone,
              ]" />
              <span class="font-mono text-[0.6875rem] text-foreground-subtle">{{ layer.number }}</span>
              <span class="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{{ layer.name }}</span>
              <span class="hidden text-xs text-foreground-muted sm:block">{{ layer.detail }}</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="mt-20 sm:mt-24">
      <div class="max-w-2xl">
        <p class="font-mono text-xs uppercase tracking-[0.14em] text-foreground-subtle">Principles</p>
        <h2 id="principles-title" class="mt-3 text-3xl font-medium tracking-[-0.035em] text-foreground sm:text-4xl">
          Considered, without becoming precious.
        </h2>
        <p class="mt-4 text-sm leading-6 text-foreground-muted sm:text-base sm:leading-7">
          Strata aims to make the common work feel coherent, then gets out of the way.
        </p>
      </div>

      <div class="principle-grid mt-8 overflow-hidden rounded-xl border border-border-faint">
        <article v-for="principle in principles" :key="principle.title" class="bg-background p-5 sm:p-6">
          <div class="flex size-10 items-center justify-center rounded-lg border border-border bg-surface shadow-raised">
            <component :is="principle.icon" class="size-4 text-foreground-muted" />
          </div>
          <h3 class="mt-5 text-sm font-medium text-foreground">{{ principle.title }}</h3>
          <p class="mt-2 text-sm leading-6 text-foreground-muted">{{ principle.description }}</p>
        </article>
      </div>
    </section>

    <section class="mt-20 sm:mt-24">
      <div class="max-w-2xl">
        <p class="font-mono text-xs uppercase tracking-[0.14em] text-foreground-subtle">The toolkit</p>
        <h2 id="toolkit-title" class="mt-3 text-3xl font-medium tracking-[-0.035em] text-foreground sm:text-4xl">
          Broad where it helps. Focused where it matters.
        </h2>
      </div>

      <div class="toolkit-grid mt-8 gap-4">
        <article class="flex min-w-0 flex-col rounded-xl border border-border bg-surface p-5 shadow-raised sm:p-6">
          <div class="flex items-start justify-between gap-4">
            <div class="flex size-10 items-center justify-center rounded-lg border border-border bg-background">
              <Layers2 class="size-4 text-foreground-muted" />
            </div>
            <span class="font-mono text-xs text-foreground-subtle">{{ componentCount }}</span>
          </div>

          <h3 class="mt-6 text-xl font-medium tracking-[-0.025em] text-foreground">Interface components</h3>
          <p class="mt-2 text-sm leading-6 text-foreground-muted">
            Forms, overlays, navigation, feedback, and the small details between them.
          </p>

          <div class="mt-6 flex flex-wrap gap-2">
            <RouterLink
              v-for="component in featuredComponents"
              :key="component.name"
              :to="component.path"
              class="rounded-full border border-border bg-background px-3 py-1.5 text-xs text-foreground-muted outline-none transition-colors hover:border-foreground/20 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
              {{ component.name }}
            </RouterLink>
          </div>

          <RouterLink
            to="/components/accordion"
            class="group mt-8 inline-flex w-fit items-center gap-1.5 rounded-sm text-sm font-medium text-foreground outline-none transition-colors hover:text-foreground-muted focus-visible:ring-3 focus-visible:ring-ring/50">
            View the component catalog
            <ArrowRight class="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none" />
          </RouterLink>
        </article>

        <article class="flex min-w-0 flex-col rounded-xl border border-border bg-surface p-5 shadow-raised sm:p-6">
          <div class="flex items-start justify-between gap-4">
            <div class="flex size-10 items-center justify-center rounded-lg border border-border bg-background">
              <MousePointer2 class="size-4 text-foreground-muted" />
            </div>
            <span class="font-mono text-xs text-foreground-subtle">{{ engines.length }}</span>
          </div>

          <h3 class="mt-6 text-xl font-medium tracking-[-0.025em] text-foreground">Headless engines</h3>
          <p class="mt-2 text-sm leading-6 text-foreground-muted">
            Focused behavior for interactions that do not fit neatly inside a component.
          </p>

          <div class="engine-grid mt-6 gap-2">
            <RouterLink
              v-for="engine in engines"
              :key="engine.name"
              :to="engine.path"
              class="group flex min-w-0 items-center gap-2.5 rounded-lg border border-border bg-background px-3 py-2.5 text-xs text-foreground-muted outline-none transition-[border-color,color,background-color,transform] hover:border-foreground/20 hover:bg-surface-muted/40 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.99] motion-reduce:transform-none">
              <component :is="engine.icon" class="size-3.5 shrink-0" />
              <span class="min-w-0 truncate">{{ engine.name }}</span>
            </RouterLink>
          </div>

          <RouterLink
            to="/engines/draggable"
            class="group mt-8 inline-flex w-fit items-center gap-1.5 rounded-sm text-sm font-medium text-foreground outline-none transition-colors hover:text-foreground-muted focus-visible:ring-3 focus-visible:ring-ring/50">
            Explore the engines
            <ArrowRight class="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none" />
          </RouterLink>
        </article>
      </div>
    </section>

    <section class="closing-panel relative mt-20 overflow-hidden rounded-xl border border-border-faint bg-surface p-6 shadow-surface sm:mt-24 sm:p-10">
      <div class="closing-line pointer-events-none absolute inset-y-0 right-0 w-1/2" />
      <div class="relative max-w-xl">
        <p class="font-mono text-xs uppercase tracking-[0.14em] text-foreground-subtle">A place to begin</p>
        <h2 id="closing-title" class="mt-3 text-3xl font-medium tracking-[-0.035em] text-foreground sm:text-4xl">
          Start with one useful piece.
        </h2>
        <p class="mt-4 text-sm leading-6 text-foreground-muted sm:text-base sm:leading-7">
          Browse the catalog, borrow what helps, and make it yours. Strata will keep growing one considered layer at a time.
        </p>
        <RouterLink
          to="/components/accordion"
          :class="[
              'mt-7 w-full sm:w-auto',
              buttonVariants({ variant: 'primary', size: 'lg' }),
          ]">
          Open the catalog
          <ArrowRight />
        </RouterLink>
      </div>
    </section>

    <footer class="flex flex-col gap-2 pb-4 pt-10 text-xs text-foreground-subtle sm:flex-row sm:items-center sm:justify-between">
      <p>Strata UI</p>
      <p>A practical Vue interface foundation.</p>
    </footer>
  </main>
</template>

<style scoped>
.hero-grid {
  background-image:
    linear-gradient(to right, var(--border-faint) 1px, transparent 1px),
    linear-gradient(to bottom, var(--border-faint) 1px, transparent 1px),
    radial-gradient(circle at 85% 0%, color-mix(in oklab, var(--foreground) 7%, transparent), transparent 35%);
  background-size: 3rem 3rem, 3rem 3rem, 100% 100%;
  mask-image: linear-gradient(to bottom, black, transparent 72%);
  opacity: 0.75;
}

.metrics-grid {
  display: grid;
}

.metric-cell + .metric-cell {
  border-top: 1px solid var(--border-faint);
}

.hero-details,
.toolkit-grid,
.principle-grid,
.engine-grid {
  display: grid;
}

.hero-details {
  grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr));
}

.strata-stage {
  background-image: linear-gradient(145deg, color-mix(in oklab, var(--surface) 72%, transparent), transparent);
}

.strata-layer {
  width: calc(100% - 1.5rem);
  transition: border-color 160ms ease, transform 160ms ease;
}

.strata-layer:hover {
  border-color: color-mix(in oklab, var(--foreground) 20%, transparent);
  transform: translateX(0.2rem);
}

.principle-grid {
  grid-template-columns: repeat(auto-fit, minmax(min(14rem, 100%), 1fr));
  gap: 1px;
  background: var(--border-faint);
}

.toolkit-grid {
  grid-template-columns: repeat(auto-fit, minmax(min(21rem, 100%), 1fr));
}

.engine-grid {
  grid-template-columns: repeat(auto-fit, minmax(min(9.5rem, 100%), 1fr));
}

.closing-line {
  background-image: repeating-linear-gradient(
    135deg,
    transparent 0,
    transparent 1.25rem,
    var(--border-faint) 1.25rem,
    var(--border-faint) calc(1.25rem + 1px)
  );
  mask-image: linear-gradient(to left, black, transparent);
}

@media (min-width: 40rem) {
  .metrics-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .metric-cell + .metric-cell {
    border-top: 0;
    border-left: 1px solid var(--border-faint);
  }
}

@media (prefers-reduced-motion: reduce) {
  .strata-layer {
    transition: none;
  }

  .strata-layer:hover {
    transform: none;
  }
}
</style>
