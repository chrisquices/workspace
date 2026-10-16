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

## Development

Strata is a Vue + Vite application. Use the Node and npm versions declared in `../../shared/package.json`.

```sh
npm install --install-links=false --ignore-scripts
npm run dev
```

## Static build

```sh
npm run build
npm run preview
```

Deploy the contents of `dist/` to a static host. Navigation uses clean paths such as `/components/button`. Configure the host to serve the app entry for requests that do not match a static file.

## Quality

```sh
npm run quality:check
```
