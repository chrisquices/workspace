import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createChatgptAutomation, waitForAutomationDelay} from '../resources/js/services/chatgpt-automation-service.js'
import {downloadGeneratedImage} from '../resources/js/services/download-service.js'

const tab = {id: 1, url: 'https://chatgpt.com/c/fixture'}
const oldResponse = {busy: false, signature: 'old', hasResponse: true, images: ['https://chatgpt.com/old.png'], refused: false, textComplete: false, activity: '', progress: '', imageCount: 1, workedFor: false}
const busy = {...oldResponse, signature: 'thinking', busy: true, images: [], activity: 'Thinking', progress: '42%', imageCount: 0}
const ready = {...oldResponse, signature: 'new', images: ['https://chatgpt.com/new.png']}
const refused = {...ready, signature: 'sorry', refused: true, images: []}

function harness(options: {autoRestart?: boolean, autoDownload?: boolean, responses?: typeof oldResponse[], initialResponse?: typeof oldResponse} = {}) {
  const settings = {autoRestart: options.autoRestart ?? false, autoDownload: options.autoDownload ?? true}
  const actions: string[] = []
  const delays: number[] = []
  const downloads: string[] = []
  const states: {isProcessing: boolean, status: string, error: string}[] = []
  const responses = [...(options.responses ?? [busy, ready, ready])]
  let sent = false
  const dependencies = {
    getSettings: () => settings,
    onChange: (state: typeof states[number]) => states.push(state),
    random: () => 0,
    wait: async (duration: number, signal: AbortSignal, onTick?: (remaining: number) => void) => {
      signal.throwIfAborted()
      delays.push(duration)
      onTick?.(Math.max(1, duration - 1000))
    },
    execute: async (_context: unknown, action: string) => {
      actions.push(action)

      if (action === 'send') sent = true
      if (action === 'inspect' && sent) return responses.shift() ?? ready

      return options.initialResponse ?? oldResponse
    },
    download: async (url: string) => {
      downloads.push(url)
    },
  }

  return {settings, actions, delays, downloads, states, dependencies}
}

test('waits through generation, downloads only the new image, then finishes one cycle', async () => {
  const check = harness()
  await createChatgptAutomation(check.dependencies).start(tab)
  assert.deepEqual(check.actions, ['inspect', 'find-edit', 'edit', 'find-send', 'send', 'inspect', 'inspect', 'inspect'])
  assert.deepEqual(check.delays, [5000, 1000, 3000, 3000, 3000, 1000])
  assert.deepEqual(check.downloads, [ready.images[0]])
  assert.equal(check.states.at(-1)?.isProcessing, false)
  assert.equal(check.states.at(-1)?.status, 'Downloaded 1 of 1 generated images successfully. Auto-restart is off. Stopped.')
})

test('old branch images are ignored even after a loading transition', async () => {
  const check = harness({responses: [oldResponse, busy, oldResponse, oldResponse, ready, ready]})
  await createChatgptAutomation(check.dependencies).start(tab)
  assert.deepEqual(check.downloads, [ready.images[0]])
  assert.equal(check.actions.filter((action) => action === 'send').length, 1)
})

for (const workedFor of [false, true]) {
  test(`Start resends an already successful conversation (Worked for: ${workedFor})`, async () => {
    const initialResponse = {...oldResponse, workedFor, textComplete: true}
    const check = harness({initialResponse, responses: [initialResponse, busy, ready, ready]})
    await createChatgptAutomation(check.dependencies).start(tab)
    assert.deepEqual(check.actions.slice(0, 5), ['inspect', 'find-edit', 'edit', 'find-send', 'send'])
    assert.equal(check.delays[0], 5000)
    assert.deepEqual(check.downloads, [ready.images[0]])
    assert.equal(check.states.at(-1)?.error, '')
  })
}

test('Worked for without an image completes the cycle and restarts instead of waiting forever', async () => {
  const completed = {...ready, signature: 'worked-without-image', images: [], imageCount: 0, workedFor: true, textComplete: true}
  const check = harness({autoRestart: true, responses: [completed, completed, ready, ready]})
  check.dependencies.download = async (url) => {
    check.downloads.push(url)
    check.settings.autoRestart = false
  }
  await createChatgptAutomation(check.dependencies).start(tab)
  assert.equal(check.actions.filter((action) => action === 'send').length, 2)
  assert.deepEqual(check.downloads, [ready.images[0]])
  assert.ok(check.states.some(({status}) => /Worked for.*finished.*No generated image.*Restarting/.test(status)))
  assert.ok(check.states.every(({error}) => !error))
})

test('Worked for still waits for its image to load and downloads before restarting', async () => {
  const loading = {...ready, signature: 'worked-loading', images: [], workedFor: true, textComplete: true}
  const completed = {...ready, workedFor: true, textComplete: true}
  const check = harness({autoRestart: true, responses: [loading, loading, completed, completed]})
  let cycles = 0
  check.dependencies.wait = async (duration) => {
    if (duration !== 5000) return

    cycles += 1

    if (cycles === 2) {
      assert.deepEqual(check.downloads, [ready.images[0]])
      assert.match(check.states.at(-1)?.status ?? '', /Worked for.*finished.*Downloaded 1 of 1.*Restarting/)
      check.settings.autoRestart = false
    }
  }
  await createChatgptAutomation(check.dependencies).start(tab)
  assert.equal(cycles, 2)
  assert.ok(check.states.every(({error}) => !error))
})

test('Worked for advances immediately when auto-download is off, even if the image is not loaded', async () => {
  const completed = {...ready, signature: 'worked-loading', images: [], workedFor: true}
  const check = harness({autoDownload: false, autoRestart: true, responses: [completed]})
  let cycles = 0
  check.dependencies.wait = async (duration) => {
    if (duration === 5000) cycles += 1
    if (cycles === 2) {
      assert.match(check.states.at(-1)?.status ?? '', /Worked for.*Auto-download is off.*Restarting/)
      check.settings.autoRestart = false
    }
  }
  await createChatgptAutomation(check.dependencies).start(tab)
  assert.deepEqual(check.downloads, [])
  assert.equal(check.actions.filter((action) => action === 'inspect').length, 2)
  assert.equal(cycles, 2)
})

test('a refusal retries the first-message flow only when auto-restart is enabled', async () => {
  const check = harness({autoRestart: true, responses: [refused, ready, ready]})
  check.dependencies.download = async (url) => {
    check.downloads.push(url)
    check.settings.autoRestart = false
  }
  await createChatgptAutomation(check.dependencies).start(tab)
  assert.equal(check.actions.filter((action) => action === 'edit').length, 2)
  assert.equal(check.actions.filter((action) => action === 'send').length, 2)
  assert.deepEqual(check.downloads, [ready.images[0]])
  assert.equal(check.delays.filter((duration) => duration === 5000).length, 2)
  assert.ok(check.states.some(({status}) => /Found “sorry”.*failed.*Restarting.*\(5s\)/.test(status)))
})

test('disabled auto-download skips saving the image', async () => {
  const check = harness({autoDownload: false})
  await createChatgptAutomation(check.dependencies).start(tab)
  assert.deepEqual(check.downloads, [])
  assert.match(check.states.at(-1)?.status ?? '', /Auto-download is off.*Auto-restart is off/)
})

test('disabled auto-restart stops after a refusal without downloading', async () => {
  const check = harness({responses: [refused]})
  await createChatgptAutomation(check.dependencies).start(tab)
  assert.equal(check.actions.filter((action) => action === 'edit').length, 1)
  assert.deepEqual(check.downloads, [])
  assert.equal(check.states.at(-1)?.isProcessing, false)
  assert.match(check.states.at(-1)?.status ?? '', /Found “sorry”.*failed/)
})

test('sorry while Thinking waits, then downloads if the finished response succeeds', async () => {
  const check = harness({responses: [{...busy, refused: true}, ready, ready]})
  const waitingStatuses: string[] = []
  check.dependencies.wait = async () => {
    waitingStatuses.push(check.states.at(-1)?.status ?? '')
  }
  await createChatgptAutomation(check.dependencies).start(tab)
  assert.equal(check.actions.filter((action) => action === 'send').length, 1)
  assert.deepEqual(check.downloads, [ready.images[0]])
  assert.ok(waitingStatuses.some((status) => /found “sorry”.*Thinking.*not a failure yet/.test(status)))
  assert.ok(check.states.every(({status}) => !status.includes('attempt failed')))
})

test('sorry becomes a failure only when Thinking has ended, then retries', async () => {
  const check = harness({autoRestart: true, responses: [{...busy, refused: true}, {...busy, refused: true}, refused, ready, ready]})
  const execute = check.dependencies.execute
  let checksAfterSend = 0
  check.dependencies.execute = async (context, action) => {
    if (action === 'send' && check.actions.includes('send')) assert.equal(checksAfterSend, 3)
    if (action === 'inspect' && check.actions.includes('send')) checksAfterSend += 1

    return execute(context, action)
  }
  check.dependencies.download = async (url) => {
    check.downloads.push(url)
    check.settings.autoRestart = false
  }
  await createChatgptAutomation(check.dependencies).start(tab)
  assert.equal(check.actions.filter((action) => action === 'send').length, 2)
  assert.deepEqual(check.downloads, [ready.images[0]])
  assert.ok(check.states.some(({status}) => /Reply check 3: found “sorry”.*failed/.test(status)))
})

test('status describes each button action and keeps response details visible during countdowns', async () => {
  const check = harness()
  const execute = check.dependencies.execute
  const actionsWithStatus: {action: string, status: string}[] = []
  const waitingStatuses: string[] = []
  check.dependencies.execute = async (context, action) => {
    actionsWithStatus.push({action, status: check.states.at(-1)?.status ?? ''})

    return execute(context, action)
  }
  check.dependencies.wait = async (duration, _signal, onTick) => {
    waitingStatuses.push(check.states.at(-1)?.status ?? '')

    if (duration > 1000) onTick?.(duration - 1000)
  }
  await createChatgptAutomation(check.dependencies).start(tab)

  for (const [action, text] of [['find-edit', 'Looking for “Edit message”'], ['edit', 'Found “Edit message”. Clicking'], ['find-send', 'Looking for “Send”'], ['send', 'Found “Send”. Clicking']]) {
    assert.ok(actionsWithStatus.some((item) => item.action === action && item.status.includes(text)))
  }

  assert.ok(waitingStatuses.some((status) => /Reply check 1: no “sorry” found.*Thinking.*42%.*\(3s\)/.test(status)))
  assert.ok(waitingStatuses.some((status) => /Clicked “Edit message”/.test(status)))
  assert.ok(waitingStatuses.some((status) => /Generated image found; confirming/.test(status)))
  assert.ok(check.states.some(({status}) => /Starting the first-message flow \(4s\)/.test(status)))
})

test('turning auto-restart off during the next countdown prevents another send', async () => {
  const check = harness({autoRestart: true})
  let countdowns = 0
  check.dependencies.wait = async (duration) => {
    if (duration === 5000) countdowns += 1
    if (countdowns === 2) check.settings.autoRestart = false
  }
  await createChatgptAutomation(check.dependencies).start(tab)
  assert.equal(check.actions.filter((action) => action === 'send').length, 1)
  assert.equal(check.states.at(-1)?.isProcessing, false)
})

for (const stopAtWait of [1, 2, 3]) {
  test(`Stop cancels pending actions at wait ${stopAtWait}`, async () => {
    const check = harness()
    let announceWaiting!: () => void
    const waiting = new Promise<void>((resolve) => {
      announceWaiting = resolve
    })
    let count = 0
    check.dependencies.wait = async (_duration, signal) => {
      count += 1

      if (count === stopAtWait) {
        announceWaiting()
        await waitForAutomationDelay(10000, signal)
      }
    }
    const automation = createChatgptAutomation(check.dependencies)
    const running = automation.start(tab)
    await waiting
    const actionsBeforeStop = [...check.actions]
    automation.stop()
    await running
    assert.deepEqual(check.actions, actionsBeforeStop)
    assert.deepEqual(check.downloads, [])
    assert.equal(check.states.at(-1)?.status, 'Stopped')
  })
}

test('a failed download stops the loop instead of reporting a successful cycle', async () => {
  const check = harness({autoRestart: true})
  check.dependencies.download = async () => {
    throw new Error('Download interrupted')
  }
  await createChatgptAutomation(check.dependencies).start(tab)
  assert.equal(check.actions.filter((action) => action === 'edit').length, 1)
  assert.equal(check.states.at(-1)?.error, 'Download interrupted')
  assert.equal(check.states.at(-1)?.isProcessing, false)
})

test('duplicate Start clicks cannot create overlapping loops', async () => {
  const check = harness()
  const automation = createChatgptAutomation(check.dependencies)
  await Promise.all([automation.start(tab), automation.start(tab)])
  assert.equal(check.actions.filter((action) => action === 'send').length, 1)
})

test('random delays stay within the requested upper bounds', async () => {
  const check = harness()
  check.dependencies.random = () => 0.999999
  await createChatgptAutomation(check.dependencies).start(tab)
  assert.equal(check.delays[0], 10000)
  assert.equal(check.delays[1], 3000)
})

test('an unchanged response times out without downloading or resending again', async () => {
  const check = harness({responses: Array.from({length: 20}, () => oldResponse)})
  await createChatgptAutomation(check.dependencies).start(tab)
  assert.deepEqual(check.downloads, [])
  assert.equal(check.actions.filter((action) => action === 'send').length, 1)
  assert.match(check.states.at(-1)?.error ?? '', /did not start/)
})

function downloadFixture() {
  const listeners = new Set<(delta: unknown) => void>()
  let state = 'in_progress'
  let announceSearch!: () => void
  const searched = new Promise<void>((resolve) => {
    announceSearch = resolve
  })
  const cancelled: number[] = []
  const options: unknown[] = []
  const api = {
    async download(option: unknown) {
      options.push(option)

      return 7
    },
    async search() {
      announceSearch()

      return [{id: 7, state, mime: 'image/png'}]
    },
    async cancel(id: number) {
      cancelled.push(id)
    },
    onChanged: {
      addListener: (listener: (delta: unknown) => void) => listeners.add(listener),
      removeListener: (listener: (delta: unknown) => void) => listeners.delete(listener),
    },
  }

  return {api, options, searched, listeners, cancelled, complete() {
    state = 'complete'
    listeners.forEach((listener) => listener({id: 7, state: {current: 'complete'}}))
  }}
}

test('a download is successful only after Chrome reports completion', async () => {
  const fixture = downloadFixture()
  let completed = false
  const result = downloadGeneratedImage(ready.images[0], new AbortController().signal, fixture.api).then(() => {
    completed = true
  })
  await fixture.searched
  assert.equal(completed, false)
  fixture.complete()
  await result
  assert.equal(completed, true)
  assert.equal(fixture.listeners.size, 0)
  assert.deepEqual(fixture.options, [{url: ready.images[0], saveAs: false, conflictAction: 'uniquify'}])
})

test('stopping cancels an in-progress download and removes its listener', async () => {
  const fixture = downloadFixture()
  const controller = new AbortController()
  const result = downloadGeneratedImage(ready.images[0], controller.signal, fixture.api)
  await fixture.searched
  controller.abort()
  await assert.rejects(result, {name: 'AbortError'})
  assert.deepEqual(fixture.cancelled, [7])
  assert.equal(fixture.listeners.size, 0)
})
