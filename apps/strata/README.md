<br />

<div align="center">
    <img src="./resources/img/logo.png" alt="StrataUI logo" height="100">
</div>

<h1 align="center">StrataUI</h1>

<p align="center">
    A showcase and gallery for the shared Vue UI package.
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

StrataUI is the showcase and gallery for [`shared/packages/js/ui`](../../shared/packages/js/ui/).

## What is included?

The UI catalog covers buttons, fields, menus, dialogs, sheets, tabs, tables, calendars, dropdowns, popovers, tooltips, navigation, upload controls, feedback, and layout utilities.

```text
../../shared/packages/js/ui/src/components/   Shared Vue UI components
../../shared/packages/js/ui/src/css/base.css  Shared theme tokens and styles
```

## Using the shared UI

For consumer setup and component imports, follow [Setting Up the Workspace](../../shared/skills/using-the-workspace/references/setting-up-the-workspace.md#for-apps-using-shared-packages-js).

Import the public stylesheet once from your application's main CSS file:

```css
@import 'workspace-packages/ui/theme.css';
```

## About this repository

This repository is the StrataUI catalog and development environment. Laravel provides the HTTP shell, Inertia renders the Vue pages, and Vite builds the frontend. The catalog has no authentication flow, application database, API, or domain backend.

`/` renders the landing page. `/components/{page}` and `/engines/{page}` resolve to the matching catalog page.

## Running the catalog locally

These requirements apply only to running the catalog.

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
