import type { CapsuleEnvironment } from '../environment'
import { javascript } from './javascript'
import styles from './vue-button/styles.js.source?raw'
import config from './vue-button/vite.config.js.source?raw'
import app from './vue-button/App.vue.source?raw'
import main from './vue-button/main.js.source?raw'
import html from './vue-button/index.html.source?raw'
import manifest from './vue-button/package.json.source?raw'
import button from '../../../../shared/packages/js/ui/src/components/button/Button.vue?raw'
import variants from '../../../../shared/packages/js/ui/src/components/button/index.ts?raw'
import spinner from '../../../../shared/packages/js/ui/src/components/spinner/Spinner.vue?raw'
import spinnerIndex from '../../../../shared/packages/js/ui/src/components/spinner/index.ts?raw'
import utils from '../../../../shared/packages/js/ui/src/utils.ts?raw'
import theme from '../../../../shared/packages/js/ui/src/css/base.css?raw'
import escodeTheme from '../../../../shared/packages/js/ui/src/css/escode.css?raw'
import esbelleTheme from '../../../../shared/packages/js/ui/src/css/esbelle.css?raw'
import pragmaTheme from '../../../../shared/packages/js/ui/src/css/pragma.css?raw'
import paragonTheme from '../../../../shared/packages/js/ui/src/css/paragon.css?raw'
import hologateTheme from '../../../../shared/packages/js/ui/src/css/hologate.css?raw'

export const vueButton: CapsuleEnvironment = {
  ...javascript,
  id: 'vue-button',
  name: 'Vue Button example',
  workspaceKey: 'environment:vue-button',
  fileTypes: [
    ...javascript.fileTypes,
    { extension: '.ts', language: 'typescript', runnable: false },
  ],
  template: {
    selectedPath: 'App.vue',
    files: [
      { path: 'package.json', content: manifest },
      { path: 'index.html', content: html },
      { path: 'main.js', content: main },
      { path: 'App.vue', content: app },
      { path: 'vite.config.js', content: config },
      { path: 'styles.js', content: styles },
      { path: 'shared/button/Button.vue', content: button },
      { path: 'shared/button/index.ts', content: variants },
      { path: 'shared/spinner/Spinner.vue', content: spinner },
      { path: 'shared/spinner/index.ts', content: spinnerIndex },
      { path: 'shared/utils.ts', content: utils },
      {
        path: 'shared/lucide.js',
        content:
          "export { default as Loader2Icon } from '../node_modules/@lucide/vue/dist/esm/icons/loader-circle.mjs';\n",
      },
      { path: 'shared/theme.css', content: theme },
      { path: 'shared/escode.css', content: escodeTheme },
      { path: 'shared/esbelle.css', content: esbelleTheme },
      { path: 'shared/hologate.css', content: hologateTheme },
      { path: 'shared/pragma.css', content: pragmaTheme },
      { path: 'shared/paragon.css', content: paragonTheme },
      { path: 'shared/css/escode.css', content: escodeTheme },
      { path: 'shared/css/esbelle.css', content: esbelleTheme },
      { path: 'shared/css/hologate.css', content: hologateTheme },
    ],
  },
}
