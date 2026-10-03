<br />

<div align="center">
    <img src="./resources/img/logo.png" alt="StrataUI logo" height="100">
</div>

<h1 align="center">StrataUI</h1>

<p align="center">
    A source-first Vue UI kit with reusable interface primitives and focused interaction engines.
    <br />
    <br />
    <br />
    <a href="https://vuejs.org/">
        <img height="32" src="https://img.shields.io/badge/Vue-42B883?style=for-the-badge&logo=vue.js&logoColor=white" alt="Vue Badge" />
    </a>
    <a href="https://www.typescriptlang.org/">
        <img height="32" src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript Badge" />
    </a>
    <a href="https://tailwindcss.com/">
        <img height="32" src="https://img.shields.io/badge/Tailwind-38BDF8?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS Badge" />
    </a>
</p>

---

## What is StrataUI?

StrataUI is a collection of Vue components, shared design foundations, and focused interaction engines for building application interfaces.

It is source-first: copy the pieces you need into your project, then own and edit them like any other application code. There is no StrataUI package abstraction or required update cycle.

### Benefits

- Copy only what your project needs.
- Edit markup, behavior, styles, and variants directly.
- Keep dependencies and implementation details visible.
- Share one token system across components and interactions.
- Adopt future fixes selectively without upgrading existing source.

## What is included?

The UI catalog covers buttons, fields, menus, dialogs, sheets, tabs, tables, calendars, dropdowns, popovers, tooltips, navigation, upload controls, feedback, and layout utilities.

StrataUI also includes draggable, droppable, dropzone, image viewer, music player, selection, video player, and virtualization engines.

```text
resources/js/components/ui/   Vue UI primitives
resources/js/engines/         Interaction engines
packages/ui/app.css         Theme tokens and shared styles
```

## Using the source

Copy `resources/js/components/ui/` and `packages/ui/app.css` into an existing Vue project. Copy `resources/js/engines/` when using the standalone engines or components that depend on them.

Preserve the directory structure and `@` alias, or update the imports for your project. Import the stylesheet once from your application entry point:

```ts
import '@components/app.css'
```

### Component requirements

The reusable source requires Vue 3, Tailwind CSS v4, and TypeScript support. Laravel, Inertia, PHP, and Composer are not required.

For the complete UI directory, install the shared dependencies with:

```bash
npm install @internationalized/date @lucide/vue @vueuse/core class-variance-authority clsx reka-ui tailwind-merge tw-animate-css vaul-vue vue-input-otp
```

If you copy individual components, install only the packages they import. `vue-sonner` is used by the catalog application, not the reusable UI directory.

## Customizing and updating

Edit copied components directly. Shared colors, typography, spacing, radii, shadows, and animations live in `packages/ui/app.css`.

Updates are optional. Copy newer components or fixes into your project only when they are useful, merging them with any local changes.

## About this repository

This repository is the StrataUI catalog and development environment. Laravel provides the HTTP shell, Inertia renders the Vue pages, and Vite builds the frontend. The catalog has no authentication flow, application database, API, or domain backend.

`/` renders the landing page. `/components/{page}` and `/engines/{page}` resolve to the matching catalog page.

## Running the catalog locally

These requirements apply only to this repository, not to projects consuming copied StrataUI source.

### Local requirements

- PHP 8.3 or newer
- Composer
- Node.js and npm

No database service or migrations are required.

### Installation

```bash
composer run setup
composer run dev
```

Open [http://localhost:8000](http://localhost:8000).

### Development checks

```bash
npm run build
npm run types:check
npm run lint:check
npm run format:check
composer run ci:check
```
