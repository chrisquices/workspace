<h1 align="center">Chrome Extension Template</h1>

<br />

<p align="center">
    Build a Chrome extension with a custom new tab and a native side panel.
</p>

<br />

<p align="center">
    <a href="#1-what-is-chrome-extension-template">What is Chrome Extension Template?</a> ·
    <a href="#2-requirements">Requirements</a> ·
    <a href="#3-installation">Installation</a> ·
    <a href="#4-usage">Usage</a>
</p>

<br />

## 1. What is Chrome Extension Template?

Each view has its own Vue page and layout. Both display a shared Strata card with a disabled Get Started button.

---

## 2. Requirements

### 2.1 Running Chrome Extension Template

- Chrome 116 or later with Developer mode enabled for extensions.

### 2.2 Building from source

- Node.js 24 and npm.
- Strata in `../lib-strata/`.

---

## 3. Installation

From `projects/app-template-extension/`, build Strata and the extension.

```bash
npm --prefix ../lib-strata install
npm --prefix ../lib-strata run build
npm ci
npm run build
```

Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked** and select the extension’s `dist/` folder.


---

## 4. Usage

Open a new tab or click the extension’s toolbar icon to open the side panel.

Customize the pages in `src/js/pages/` and the shared card in `src/js/components/WelcomeCard.vue`. After editing, run `npm run build` and reload the extension at `chrome://extensions`.

Run `npm run types:check` to check types. Use `npm run dev` for local development or `npm run preview` to preview the build.

---

[Back to top ↑](#1-what-is-chrome-extension-template)
