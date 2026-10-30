import { cpSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";

const source = join(import.meta.dirname, "../../vendor/nativephp/desktop/resources/electron");

// Use the installed NativePHP runtime instead of maintaining a second copy of its source.
for (const path of [
  "electron-plugin/dist",
  "src/main/splash.js",
  "build",
  "php.js",
  "electron-builder.mjs",
]) {
  const destination = join(import.meta.dirname, path);
  mkdirSync(dirname(destination), { recursive: true });
  cpSync(join(source, path), destination, { recursive: true });
}
