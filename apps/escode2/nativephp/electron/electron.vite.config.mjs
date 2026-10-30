import { join, resolve } from "node:path";
import { defineConfig, externalizeDepsPlugin } from "electron-vite";

const appPath = process.env.APP_PATH || resolve(import.meta.dirname, "../..");
const buildPath =
  process.env.NATIVEPHP_BUILD_PATH || join(appPath, "vendor/nativephp/desktop/resources/build");

export default defineConfig({
  main: {
    define: {
      "import.meta.env.MAIN_VITE_NATIVEPHP_BUILD_PATH": JSON.stringify(buildPath),
    },
    plugins: [
      externalizeDepsPlugin(),
      {
        name: "watch-native-provider",
        buildStart() {
          this.addWatchFile(join(appPath, "app/Providers/NativeAppServiceProvider.php"));
        },
      },
    ],
  },
  preload: {
    build: {
      rollupOptions: {
        input: { terminal: join(import.meta.dirname, "src/preload/terminal.js") },
        output: { format: "cjs", entryFileNames: "[name].cjs" },
      },
    },
  },
});
