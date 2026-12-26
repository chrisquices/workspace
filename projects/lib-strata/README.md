<h1 align="center">Strata</h1>

<br />

<p align="center">
    Strata provides headless TypeScript engines and Vue components for workspace apps.
</p>

<br />

<p align="center">
    <a href="#1-what-is-strata">What is Strata?</a> ·
    <a href="#2-requirements">Requirements</a> ·
    <a href="#3-installation">Installation</a> ·
    <a href="#4-usage">Usage</a>
</p>

<br />

## 1. What is Strata?

The build writes JavaScript, CSS, assets and TypeScript declarations to `dist/`.

---

## 2. Requirements

### 2.1 Building from source

- Node.js and npm.

---

## 3. Installation

Run `npm install` in the library directory, then run `npm run build`.

---

## 4. Usage

Import the base styles once in your app, then import components from their package entry points.

```ts
import "lib-strata/ui/css/base.css";
import { Button } from "lib-strata/ui/primitives/button";
```

Headless engines are available separately, for example `lib-strata/headless/selection`. Call the engine’s `destroy()` method when the owning view is removed.

### 4.1 Commands

```bash
npm install
```

```bash
npm run build
```

```bash
npm run watch
```

---

[Back to top ↑](#1-what-is-strata)
