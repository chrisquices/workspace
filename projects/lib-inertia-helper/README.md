<h1 align="center">Inertia Helper</h1>

<br />

<p align="center">
    Create Vue forms with Inertia and show flash messages and validation errors as toasts.
</p>

<br />

<p align="center">
    <a href="#1-what-is-inertia-helper">What is Inertia Helper?</a> ·
    <a href="#2-requirements">Requirements</a> ·
    <a href="#3-installation">Installation</a> ·
    <a href="#4-usage">Usage</a>
</p>

<br />

## 1. What is Inertia Helper?

Forms can manage their own open state and keep the loading indicator visible for a minimum duration.

---

## 2. Requirements

### 2.1 Running Inertia Helper

- Vue 3, Inertia 3 and lib-strata.

### 2.2 Building from source

- Node.js, npm and a built copy of lib-strata in the adjacent project directory.

---

## 3. Installation

Run `npm install` in the library directory, then run `npm run build`.

---

## 4. Usage

Call `useInertiaHelperForm` in Vue setup. Pass initial values to `show` and call `hide` to reset the form and clear errors.

```ts
import { useInertiaHelperForm } from "lib-inertia-helper";

const form = useInertiaHelperForm({
    config: { openable: true, minimumLoading: true },
    form: { name: "" },
});

form.show({ name: "Alex" });
```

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

[Back to top ↑](#1-what-is-inertia-helper)
