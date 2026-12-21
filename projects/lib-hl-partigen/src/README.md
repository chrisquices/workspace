# Partigen

Partigen owns a canvas, animation clock, painting playback, and independently
controlled particle objects. The engine core is independent of its renderer.
Install the optional peer dependency `pixi.js` to use the Pixi adapter.

```ts
import {createPartigen} from 'lib-hl-partigen';
import {loadPartigenPixiRenderer} from 'lib-hl-partigen/pixi';

const partigen = createPartigen({
    element: hostElement,
    config: {
        rendering: {
            factory: loadPartigenPixiRenderer,
            background: '#000000',
        },
    },
});

const unsubscribe = partigen.subscribe(function (state) {
    console.log(state.status);
});

// Release the engine when its owning view is disposed.
unsubscribe();
partigen.destroy();
```

The host must be a mounted HTML element with an animation-capable owning window.
Renderer initialization is asynchronous; observe `state.status` and
`config.events.onError` for readiness and failures. The renderer factory and
`limits.maxObjects` are construction-only settings. Other supported settings
are updated through `partigen.config`.

Public entry points:

- `lib-hl-partigen`: engine factory and public types.
- `lib-hl-partigen/types`: complete type declarations.
- `lib-hl-partigen/pixi`: `loadPartigenPixiRenderer`.
- `lib-hl-partigen/story`: `parseStory`, `getShotDuration`,
  `getStoryClip`, and story types.

Other modules are private implementation details.
