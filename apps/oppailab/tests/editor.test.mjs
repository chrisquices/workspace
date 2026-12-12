import assert from "node:assert/strict"
import { test, before, after } from "node:test"
import { chromium } from "playwright"
import { basename, join } from "node:path"
import { readFile } from "node:fs/promises"

const custom = process.env.OPPAILAB_TEST_IMAGE
const shots = process.env.OPPAILAB_SHOTS
let browser
before(async () => {
    browser = await chromium.launch({ executablePath: process.env.OPPAILAB_BROWSER })
})
after(async () => browser?.close())

async function open(t, software = false, hasTouch = false) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, hasTouch })
    const errors = []
    page.on("pageerror", error => errors.push(error.message))
    page.on("request", request => {
        if (/^https?:/.test(request.url())) errors.push(request.url())
    })
    t.after(async () => {
        await page.close()
        assert.deepEqual(errors, [])
    })
    if (software) await page.addInitScript(() => {
        const get = HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext = function(context, ...args) {
            return context === "webgl" ? null : get.call(this, context, ...args)
        }
    })
    page.setDefaultTimeout(4500)
    await page.goto(new URL("../dist/OppaiLab.html", import.meta.url).href)
    await page.evaluate(() => document.fonts.ready)
    return page
}

async function screenshot(page, name) {
    if (shots) await page.screenshot({ path: join(shots, name + ".png") })
}

async function importGrid(page) {
    // Regular markings make displacements measurable on both sides of the image.
    const base64 = await page.evaluate(() => {
        const c = document.createElement("canvas")
        c.width = 640
        c.height = 800
        const ctx = c.getContext("2d")
        const gradient = ctx.createLinearGradient(0, 0, 640, 800)
        gradient.addColorStop(0, "#463065")
        gradient.addColorStop(1, "#ce789a")
        ctx.fillStyle = gradient
        ctx.fillRect(0, 0, c.width, c.height)
        ctx.fillStyle = "#ffdbee"
        for (let i = 0; i < 800; i += 16) {
            ctx.fillRect(i, 0, 2, 800)
            ctx.fillRect(0, i, 640, 2)
        }
        return c.toDataURL().split(",")[1]
    })
    await page.locator("#file").setInputFiles({
        name: "Grid.png", mimeType: "image/png", buffer: Buffer.from(base64, "base64")
    })
    await page.locator("#overlays").waitFor()
}

async function frame(page) {
    return page.evaluate(async () => {
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        const c = document.createElement("canvas")
        c.width = 640
        c.height = 800
        const ctx = c.getContext("2d")
        ctx.drawImage(document.querySelector("#canvas"), 0, 0)
        function sample(x, y) {
            const { data } = ctx.getImageData(x - 35, y - 35, 70, 70)
            return data.reduce((sum, v) => (Math.imul(31, sum) + v) | 0, 0)
        }
        return [sample(209, 480), sample(431, 480), sample(50, 50)]
    })
}

test("loads a supplied local PNG at its original dimensions in static edit mode", { skip: !custom }, async t => {
    const page = await open(t)
    const bytes = await readFile(custom)
    await page.locator("#file").setInputFiles(custom)
    await page.locator("#overlays").waitFor()
    assert.equal(await page.locator("#name").innerText(), basename(custom))
    assert.equal(await page.locator("#view").getAttribute("data-mode"), "edit")
    const result = await page.locator("canvas").evaluate(async c => {
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        const ctx = document.createElement("canvas").getContext("2d")
        ctx.drawImage(c, 0, 0, 100, 100)
        const colors = new Set(ctx.getImageData(0, 0, 100, 100).data)
        return [c.width, c.height, colors.size > 25]
    })
    assert.deepEqual(result, [bytes.readUInt32BE(16), bytes.readUInt32BE(20), true])
    assert.deepEqual(await readFile(custom), bytes)
})

test("fits the workspace on desktop and touch screens, rejects bad imports without losing the image", async t => {
    const page = await open(t, false, true)
    await screenshot(page, "start")
    await page.setViewportSize({ width: 390, height: 844 })
    await screenshot(page, "mobile")
    await importGrid(page)
    const box = await page.locator("#art").boundingBox()
    const view = await page.locator("#view").boundingBox()
    assert.ok(box.y > view.y && box.y + box.height < view.y + view.height)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
    await screenshot(page, "small-edit")
    const left = await page.locator(".zone").first().boundingBox()
    await page.tap("#play")
    await page.uncheck("#idle")
    await page.tap("#restore")
    const base = await frame(page)
    await page.touchscreen.tap(left.x + left.width / 2, left.y + left.height / 2)
    const moved = await frame(page)
    assert.notEqual(moved[0], base[0])
    assert.deepEqual(moved.slice(1), base.slice(1))
    await screenshot(page, "small-play")
    await page.locator("#file").setInputFiles({
        name: "bad.png", mimeType: "image/png", buffer: Buffer.from("oops")
    })
    await page.locator("#notice").waitFor()
    assert.equal(await page.locator("#name").innerText(), "Grid.png")
    assert.ok(await page.isEnabled("#export"))
})

test("accepts drops and pastes, rescales oversized art and preserves slider history", async t => {
    const page = await open(t)
    for (const method of ["drop", "paste"]) {
        await page.evaluate(async method => {
            const c = document.createElement("canvas")
            c.width = 5120
            c.height = 1280
            const blob = await new Promise(resolve => c.toBlob(resolve))
            const files = new DataTransfer()
            files.items.add(new File([blob], method + ".png", { type: blob.type }))
            window.dispatchEvent(method === "drop"
                ? new DragEvent("drop", { dataTransfer: files })
                : new ClipboardEvent("paste", { clipboardData: files }))
        }, method)
        await page.getByText(method + ".png", { exact: true }).waitFor()
        assert.equal(await page.locator("#resolution").innerText(), "4096 × 1024")
        const position = page.getByRole("slider", { name: "Center Y" })
        await position.press("ArrowRight")
        assert.equal(await position.inputValue(), "60.1")
        await page.keyboard.press("Control+z")
        assert.equal(await position.inputValue(), "60")
        await page.keyboard.press("Control+Shift+z")
        assert.equal(await position.inputValue(), "60.1")
    }
})

test("moves and resizes zones, undoes changes and applies side-specific presets", async t => {
    const page = await open(t)
    await importGrid(page)
    await screenshot(page, "edit")
    const left = page.locator(".zone").first()
    const getBox = () => left.boundingBox()
    const initial = await getBox()
    await left.dragTo(left, { targetPosition: { x: 60, y: 55 } })
    assert.ok((await getBox()).x < initial.x)
    await page.click("#undo")
    assert.deepEqual(await getBox(), initial)
    await page.click("#redo")
    assert.ok((await getBox()).x < initial.x)
    const handle = await left.locator("[data-handle=s]").boundingBox()
    await page.mouse.move(handle.x + 6, handle.y + 6)
    await page.mouse.down()
    await page.mouse.move(handle.x + 6, handle.y + 30, { steps: 4 })
    await page.mouse.up()
    assert.ok((await getBox()).height > initial.height)
    await page.click("#reset")
    assert.deepEqual(await getBox(), initial)
    await page.click("#play")
    await screenshot(page, "play")
    await page.click('[data-target="0"]')
    await page.click('[data-preset="Soft"]')
    await page.click('[data-target="1"]')
    assert.equal(await page.getByLabel("Strength").inputValue(), "65")
    await page.click('[data-target="0"]')
    assert.equal(await page.getByLabel("Strength").inputValue(), "45")
    await page.click("#plus")
    assert.ok((await page.locator("#art").boundingBox()).width > 600)
    await page.click("#fit")
    await page.click("#edit")
    assert.deepEqual(await getBox(), initial)
})

for (const software of [false, true]) {
    test((software ? "Canvas" : "WebGL") + " moves only the dragged zone, freezes on pause and resets to the source", async t => {
        const page = await open(t, software)
        await importGrid(page)
        const base = await frame(page)
        const left = await page.locator(".zone").first().boundingBox()
        if (!software) assert.ok(await page.locator("#canvas").evaluate(c => !!c.getContext("webgl")))
        await page.click("#play")
        await page.uncheck("#idle")
        await page.click("#restore")
        const x = left.x + left.width / 2
        const y = left.y + left.height / 2
        await page.mouse.move(x, y)
        await page.mouse.down()
        await page.mouse.move(x + 10, y + 38, { steps: 4 })
        const moved = await frame(page)
        assert.notEqual(moved[0], base[0])
        assert.deepEqual(moved.slice(1), base.slice(1))
        await page.mouse.up()
        await page.click("#pause")
        const paused = await frame(page)
        assert.deepEqual(await frame(page), paused)
        await page.click("#restore")
        assert.deepEqual(await frame(page), base)
        await page.click("#action")
        const bounce = await frame(page)
        assert.notEqual(bounce[0], base[0])
        assert.notEqual(bounce[1], base[1])
        assert.equal(bounce[2], base[2])
    })
}

test("saves a full-size still and a playable live recording", async t => {
    const page = await open(t)
    await importGrid(page)
    await page.click("#action")
    await page.click("#export")
    const png = page.waitForEvent("download")
    await page.click("#still")
    const bytes = await readFile(await (await png).path())
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [640, 800])
    await page.click("#export")
    await page.selectOption("#duration", "3")
    const video = page.waitForEvent("download", { timeout: 10000 })
    await page.click("#record")
    await page.click("#action")
    const data = await readFile(await (await video).path())
    assert.ok(data.length > 5000)
    const player = await browser.newPage()
    t.after(() => player.close())
    const result = await player.evaluate(async base64 => {
        const v = document.createElement("video")
        v.src = "data:video/webm;base64," + base64
        v.muted = true
        await v.play()
        const c = document.createElement("canvas")
        const ctx = c.getContext("2d")
        const sample = () => {
            ctx.drawImage(v, 135, 420, 148, 120, 0, 0, 148, 120)
            return c.toDataURL()
        }
        const initial = sample()
        await new Promise(resolve => {
            v.ontimeupdate = () => { if (v.currentTime > 0.35 || v.ended) resolve() }
        })
        return [v.videoWidth, v.videoHeight, initial !== sample()]
    }, data.toString("base64"))
    assert.deepEqual(result, [640, 800, true])
    assert.ok(await page.isEnabled("#open"))
})
