import { readFile, mkdir, writeFile } from "node:fs/promises"
import { rolldown } from "rolldown"
import * as icons from "lucide"

const read = file => readFile(file, "utf8")
const bundle = await rolldown({ input: "src/app.ts" })
const { output: [script] } = await bundle.generate({ format: "iife" })
await bundle.close()

// Bake assets into a single offline page, including only the icons we use.
const icon = (_, name) => {
    if (!icons[name]) throw new Error("Unknown icon " + name)
    const shapes = icons[name].map(([tag, attrs]) =>
        "<" + tag + " " + Object.entries(attrs).map(([key, value]) => key + '="' + value + '"').join(" ") + "/>"
    ).join("")
    return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + shapes + "</svg>"
}
const font = await readFile("node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2")
const css = (await read("src/app.css")).replace("FONT_DATA", font.toString("base64"))
const html = (await read("src/index.html"))
    .replace(/<i data-icon="(\w+)"><\/i>/g, icon)
    .replace("<!-- CSS -->", () => "<style>" + css + "</style>")
    .replace("<!-- JS -->", () => "<script>" + script.code + "</script>")
const licenses = await Promise.all(["lucide", "@fontsource-variable/dm-sans"].map(name => read("node_modules/" + name + "/LICENSE")))
await mkdir("dist", { recursive: true })
await writeFile("dist/OppaiLab.html", html + "\n<!--\n" + licenses.join("\n") + "\n-->\n")
