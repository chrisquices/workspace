<h1 align="center">Blackbox</h1>

<br />

<p align="center">
    Customize the sites you visit, save media and follow accounts from your Chrome new tab.
    <br />
    <br />
    <br />
    <img height="32" src="https://img.shields.io/badge/Vue-4FC08D?style=for-the-badge&amp;logo=vuedotjs&amp;logoColor=white" alt="Vue" />
    <img height="32" src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&amp;logo=vite&amp;logoColor=white" alt="Vite" />
    <img height="32" src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&amp;logo=tailwindcss&amp;logoColor=white" alt="Tailwind CSS" />
</p>

<br />

<p align="center">
    <a href="#1-what-is-blackbox">What is Blackbox?</a> ·
    <a href="#2-requirements">Requirements</a> ·
    <a href="#3-installation">Installation</a> ·
    <a href="#4-usage">Usage</a>
</p>

<br />

## 1. What is Blackbox?

Blackbox adds a side panel with controls for the site open in your current tab. Open a new tab to browse your feed or use ComfyUI to create videos from reference images.

---

## 2. Requirements

### 2.1 Running Blackbox

- Google Chrome with Developer mode enabled for extensions.

### 2.2 Building from source

- Node.js 24.11 or later and npm.
- The Strata project in `../lib-strata/`.

---

## 3. Installation

From `projects/app-blackbox/`, build Strata first, then Blackbox.

```bash
npm --prefix ../lib-strata install
npm --prefix ../lib-strata run build
npm ci
npm run build:production
```

Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked** and select `projects/app-blackbox/dist/`.


---

## 4. Usage

Click the Blackbox toolbar icon to open the side panel. Open a new tab to switch between Feed and ComfyUI.

For local development, run `npm run dev:extension` and reload Blackbox once in Chrome. Run `npm run build` after edits to refresh the extension. Use `npm run reload:status` to check the connection.

To switch back to production, stop the reload helper, run `npm run build:production` and reload Blackbox in Chrome.

---

[Back to top ↑](#1-what-is-blackbox)
