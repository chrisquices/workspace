# Strata

Strata provides headless TypeScript engines and Vue components for workspace apps.

## Build

Run from the library directory.

```sh
npm install
npm run build
```

The build writes JavaScript, CSS, assets and TypeScript declarations to `dist/`.

## Usage

Import the base styles once in your app, then import components from their package entry points.

```ts
import "lib-strata/ui/css/base.css";
import { Button } from "lib-strata/ui/primitives/button";
```

Headless engines are available separately, for example `lib-strata/headless/selection`. Call the engine’s `destroy()` method when the owning view is removed.
