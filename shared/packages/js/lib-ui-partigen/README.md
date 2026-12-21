# Partigen

Partigen owns a canvas, animation clock, painting playback, and independently
controlled particle objects. The engine core is independent of its renderer.
The optional Pixi adapter uses the package's `pixi.js` dependency.

```ts
import {createPartigen} from 'workspace-packages/ui-engines/partigen';
import {loadPartigenPixiRenderer} from 'workspace-packages/ui-engines/partigen/pixi';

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

- `workspace-packages/ui-engines/partigen`: engine factory and public types.
- `workspace-packages/ui-engines/partigen/types`: complete type declarations.
- `workspace-packages/ui-engines/partigen/pixi`: `loadPartigenPixiRenderer`.
- `workspace-packages/ui-engines/partigen/story`: `parseStory`, `getShotDuration`,
  `getStoryClip`, and story types.

Other modules are private implementation details imported through
`#ui-engines/partigen/*`. Follow the [shared engine standard](../../../README.md#ui-engines)
when maintaining this engine.
