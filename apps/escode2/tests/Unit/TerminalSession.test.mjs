import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { watch } from "vue";

class Renderer {
  static instances = [];
  cols = 80;
  rows = 24;
  output = "";
  opens = 0;
  disposed = false;
  constructor(options) {
    this.options = options;
    Renderer.instances.push(this);
  }
  loadAddon() {}
  open() {
    this.opens++;
  }
  resize() {}
  onData() {
    return { dispose() {} };
  }
  onBinary() {
    return { dispose() {} };
  }
  onResize() {
    return { dispose() {} };
  }
  write(data, callback) {
    this.output += data;
    queueMicrotask(callback);
  }
  reset() {
    this.output = "";
  }
  clear() {
    this.output = "";
  }
  focus() {}
  blur() {}
  dispose() {
    this.disposed = true;
  }
}

mock.module("@xterm/xterm", { namedExports: { Terminal: Renderer } });
mock.module("@xterm/addon-fit", {
  namedExports: {
    FitAddon: class {
      proposeDimensions() {
        return { cols: 80, rows: 24 };
      }
    },
  },
});
const { getTerminal, closeTerminal, restartTerminal } =
  await import("../../resources/js/services/terminal.ts");
let nextId = 1000;

async function setup(t) {
  const globals = [
    "window",
    "document",
    "getComputedStyle",
    "requestAnimationFrame",
    "cancelAnimationFrame",
    "ResizeObserver",
  ];
  const originals = globals.map((name) => Object.getOwnPropertyDescriptor(globalThis, name));
  const calls = [];
  let sequence = 0;
  let data;
  let exit;
  const bridge = {
    async create() {
      const id = String(++sequence);
      calls.push(["create", id]);

      return { id };
    },
    async start(id) {
      calls.push(["start", id]);
    },
    async close(id) {
      calls.push(["close", id]);
    },
    async write() {},
    async resize() {},
    async acknowledge() {},
    onData(callback) {
      data = callback;

      return () => {};
    },
    onExit(callback) {
      exit = callback;

      return () => {};
    },
  };
  const element = { style: {}, remove() {} };
  const owner = {
    isConnected: true,
    clientWidth: 640,
    clientHeight: 300,
    appendChild(child) {
      this.child = child;
    },
  };
  Object.assign(globalThis, {
    window: { escodeTerminal: bridge },
    document: { createElement: () => element, fonts: { ready: Promise.resolve() } },
    getComputedStyle: () => ({
      getPropertyValue: () => "",
      color: "white",
      backgroundColor: "black",
    }),
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    ResizeObserver: class {
      observe() {}
      disconnect() {}
    },
  });
  const id = nextId++;
  t.after(async () => {
    await closeTerminal(id);
    globals.forEach((name, index) => {
      if (originals[index]) Object.defineProperty(globalThis, name, originals[index]);
      else delete globalThis[name];
    });
  });
  const handle = await getTerminal(id);
  const running = new Promise((resolve) => {
    const stop = watch(
      () => handle.state.phase,
      (phase) => {
        if (phase === "running") {
          stop();
          resolve();
        }
      },
    );
  });
  handle.attach(owner, false);
  await running;

  return {
    id,
    handle,
    bridge,
    calls,
    owner,
    element,
    renderer: Renderer.instances.at(-1),
    data: (event) => data(event),
    exit: (event) => exit(event),
  };
}

await test("restart replaces the shell and clears output without replacing the view", async (t) => {
  const app = await setup(t);
  app.data({ id: "1", data: "old output" });
  await restartTerminal(app.id);

  assert.equal(await getTerminal(app.id), app.handle);
  assert.equal(app.owner.child, app.element);
  assert.equal(app.renderer.opens, 1);
  assert.equal(app.renderer.disposed, false);
  assert.equal(app.renderer.output, "");
  assert.deepEqual(app.calls, [
    ["create", "1"],
    ["start", "1"],
    ["close", "1"],
    ["create", "2"],
    ["start", "2"],
  ]);
  app.data({ id: "1", data: "stale output" });
  app.exit({ id: "1", exitCode: 0 });
  app.data({ id: "2", data: "fresh prompt" });
  assert.equal(app.renderer.output, "fresh prompt");
  assert.equal(app.handle.state.phase, "running");
});

await test("failed shell cleanup preserves the session for a restart retry", async (t) => {
  const app = await setup(t);
  const close = app.bridge.close.bind(app.bridge);
  app.bridge.close = async () => {
    throw new Error("Close failed");
  };
  await assert.rejects(restartTerminal(app.id), /Close failed/);
  assert.equal(app.handle.state.phase, "error");
  assert.equal(app.renderer.disposed, false);
  app.bridge.close = close;
  await restartTerminal(app.id);
  assert.equal(app.handle.state.phase, "running");
  assert.deepEqual(
    app.calls.filter(([operation]) => operation === "close"),
    [["close", "1"]],
  );
});

await test("failed shell creation leaves the same view available to retry", async (t) => {
  const app = await setup(t);
  const create = app.bridge.create.bind(app.bridge);
  app.bridge.create = async () => {
    throw new Error("Create failed");
  };
  await assert.rejects(restartTerminal(app.id), /Create failed/);
  assert.equal(app.handle.state.phase, "error");
  app.bridge.create = create;
  await restartTerminal(app.id);
  assert.equal(app.handle.state.phase, "running");
  assert.equal(app.renderer.opens, 1);
});

await test("duplicate restarts share one operation and closing during restart cleans up", async (t) => {
  const app = await setup(t);
  const close = app.bridge.close.bind(app.bridge);
  let release;
  let entered;
  const closingShell = new Promise((resolve) => {
    entered = resolve;
  });
  app.bridge.close = async (id) => {
    entered();
    await new Promise((resolve) => {
      release = resolve;
    });
    await close(id);
  };
  const restart = app.handle.restart();
  assert.equal(app.handle.restart(), restart);
  await closingShell;
  const rejection = assert.rejects(restart, /Unable to restart/);
  const closing = closeTerminal(app.id);
  release();
  await rejection;
  await closing;
  assert.equal(app.handle.state.phase, "closed");
  assert.equal(app.renderer.disposed, true);
  assert.deepEqual(app.calls, [
    ["create", "1"],
    ["start", "1"],
    ["close", "1"],
  ]);
});
