// @vitest-environment node
import { readFile } from 'node:fs/promises'
import { JSDOM } from 'jsdom'
import ts from 'typescript'
import { expect, it } from 'vitest'
import { vueButton } from '../../capsule/environments/vue-button'
import { createProject } from '../../capsule/environment'
import { file, text, javascriptRuntime } from './javascript-runtime'

it('compiles the real shared Button and theme in Capsule, serves it and recompiles edits', async () => {
  const runtime = await javascriptRuntime(vueButton.id)
  const { capsule } = runtime
  const output: string[] = []
  let files = createProject(vueButton)
  let dom: JSDOM | undefined
  try {
    expect(text(files, 'shared/button/Button.vue')).toBe(
      await readFile('../../shared/packages-js/ui/src/components/button/Button.vue', 'utf8'),
    )
    expect(text(files, 'shared/theme.css')).toBe(
      await readFile('../../shared/packages-js/ui/src/theme.css', 'utf8'),
    )
    for (const action of ['install', 'build']) {
      const result = await capsule.execute(action, files, (event) => output.push(event.text))
      if (result.error) throw new Error(result.error)
      files = result.files
    }
    const css = text(files, 'styles.generated.css')
    for (const rule of [
      '.tone-primary',
      '.h-control-height',
      '.animate-spin',
      '.absolute',
      'disabled',
      '--primary:',
      'data-theme=',
    ])
      expect(css).toContain(rule)
    expect(css).not.toContain('@utility')
    let listening!: (port: number) => void
    const ready = new Promise<number>((resolve) => {
      listening = resolve
    })
    const serving = capsule.execute(
      'serve',
      files,
      (event) => output.push(event.text),
      undefined,
      (event) => {
        if (event && 'port' in event) listening(event.port)
      },
    )
    const completion = serving.catch((error) => error as Error)
    const port = await Promise.race([
      ready,
      completion.then((result) => {
        throw new Error(
          result instanceof Error ? result.message : (result.error ?? 'Server exited'),
        )
      }),
    ])
    async function get(path: string) {
      const response = await capsule.fetchPreview(port, {
        method: 'GET',
        path,
        headers: [['Host', 'localhost:3000']],
        body: new Uint8Array(),
      })
      expect(response.status).toBe(200)
      return new TextDecoder().decode(response.body)
    }
    expect(await get('/')).toContain('Shared Vue Button')
    expect(await get('/main.js')).toContain('/App.vue')
    expect(await get('/App.vue')).toContain('Clicked')
    expect(await get('/shared/button/Button.vue')).toContain('data-slot')
    expect(await get('/shared/spinner/Spinner.vue')).toContain('Loading')
    expect(await get('/styles.generated.css')).toContain('.tone-primary')
    const modules = new Set<string>()
    const pending = ['/main.js']
    while (pending.length) {
      const path = pending.pop()!
      if (modules.has(path)) continue
      modules.add(path)
      const source = ts.createSourceFile(
        path,
        await get(path),
        ts.ScriptTarget.Latest,
        false,
        ts.ScriptKind.JS,
      )
      for (const statement of source.statements) {
        if (!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) continue
        const imported = statement.moduleSpecifier
        if (!imported || !ts.isStringLiteral(imported)) continue
        expect(imported.text.startsWith('/') || imported.text.startsWith('.')).toBe(true)
        const url = new URL(imported.text, 'http://guest.test' + path)
        pending.push(url.pathname + url.search)
      }
    }
    expect([...modules].some((path) => path.includes('/Primitive/Primitive.js'))).toBe(true)
    expect([...modules].some((path) => path.includes('/icons/loader-circle.mjs'))).toBe(true)

    // Execute the guest-built client artifact in a DOM test, without a browser.
    const built = await get('/dist/index.html')
    const script = built.match(/src="([^"]+\.js)"/)?.[1]
    expect(script).toBeDefined()
    const bundle = await get('/dist' + script!)
    dom = new JSDOM('<div id="app"></div>', {
      runScripts: 'outside-only',
      url: 'http://guest.test/',
    })
    dom.window.eval(bundle)
    const counter = dom.window.document.querySelector<HTMLButtonElement>('[data-testid="counter"]')!
    expect(counter.textContent).toBe('Clicked 0 times')
    counter.click()
    await Promise.resolve()
    expect(counter.textContent).toBe('Clicked 1 times')
    expect(
      dom.window.document.querySelector<HTMLButtonElement>('[data-testid="disabled"]')!.disabled,
    ).toBe(true)
    const loading = dom.window.document.querySelector<HTMLButtonElement>('[data-testid="loading"]')!
    expect(loading.disabled).toBe(true)
    expect(loading.querySelector('[aria-label="Loading"]')).not.toBeNull()
    dom.window.document.querySelector<HTMLButtonElement>('[data-testid="toggle"]')!.click()
    await Promise.resolve()
    expect(loading.disabled).toBe(false)
    expect(loading.querySelector('[aria-label="Loading"]')).toBeNull()
    files = files.map((source) =>
      source.path === 'shared/button/Button.vue'
        ? file(
            source.path,
            text(files, source.path)
              .replace('data-slot="button"', 'data-slot="edited-button"')
              .replace("'relative'", "'relative ring-8'"),
          )
        : source,
    )
    await capsule.sync(files)
    await expect
      .poll(() => get('/shared/button/Button.vue?edited=1'), { timeout: 10_000 })
      .toContain('edited-button')
    expect(await get('/styles.generated.css')).toContain('.ring-8')
    capsule.stop()
    expect(await completion).toBeInstanceOf(Error)
  } catch (error) {
    throw new Error(String(error) + '\n' + output.join(''))
  } finally {
    dom?.window.close()
    await runtime.close()
  }
}, 240_000)
