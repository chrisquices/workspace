import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { app, utilityProcess } from "electron";

const directory = mkdtempSync(join(tmpdir(), "escode-terminal-test-"));
app.setPath("userData", join(directory, "electron"));
const pending = new Map();
const outputs = new Map();
const exits = new Map();
let worker;
let result = 0;

function request(action, id, payload = {}) {
  const requestId = randomUUID();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(requestId);
      reject(new Error(`Timed out: ${action}`));
    }, 10000);
    pending.set(requestId, { resolve, reject, timer });
    worker.postMessage({ requestId, action, id, payload });
  });
}

async function waitFor(predicate, message) {
  const deadline = Date.now() + 10000;
  while (!predicate()) {
    assert.ok(Date.now() < deadline, message);
    await delay(25);
  }
}

async function run() {
  try {
    await app.whenReady();
    app.dock?.hide();
    const chunks = join(import.meta.dirname, "../out/main");
    const host = readdirSync(chunks).find(
      (file) => file.startsWith("terminal-host-") && file.endsWith(".js"),
    );
    assert.ok(host, "The terminal utility process must be included in the build");
    worker = utilityProcess.fork(join(chunks, host), [], { serviceName: "Escode Terminal Test" });
    worker.on("message", (message) => {
      if (message.type === "response") {
        const callback = pending.get(message.requestId);
        if (!callback) return;
        pending.delete(message.requestId);
        clearTimeout(callback.timer);
        if (message.error) callback.reject(new Error(message.error));
        else callback.resolve(message.result);
      } else if (message.type === "data") {
        outputs.set(message.id, (outputs.get(message.id) || "") + message.data);
        worker.postMessage({
          action: "acknowledge",
          id: message.id,
          payload: { length: message.data.length },
        });
      } else if (message.type === "exit") {
        exits.set(message.id, message);
      }
    });

    await assert.rejects(request("create", "invalid", { cwd: "relative" }), /absolute directory/);
    await assert.rejects(request("create", "invalid", { cwd: directory, cols: 0 }), /dimensions/);

    const id = randomUUID();
    const terminal = await request("create", id, { cwd: directory, cols: 80, rows: 24 });
    assert.equal(terminal.cwd, directory);
    assert.ok(terminal.pid > 0);
    assert.equal(
      outputs.has(id),
      false,
      "Output waits until the frontend subscribes and starts the session",
    );
    await request("start", id);
    await request("write", id, { data: "printf '\\n%s%s\\n' ESCODE_ READY\r" });
    await waitFor(
      () => outputs.get(id)?.includes("ESCODE_READY"),
      "Shell input must produce output",
    );
    await request("write", id, { data: "printf '\\n%s\\n' \"$PWD\"\r" });
    await waitFor(
      () => outputs.get(id)?.includes(directory),
      "Shell must use the requested directory",
    );

    await request("resize", id, { cols: 101, rows: 37 });
    await request("write", id, { data: "stty size\r" });
    await waitFor(
      () => outputs.get(id)?.includes("37 101"),
      "Resizing must update the real pseudo-terminal",
    );
    await assert.rejects(request("resize", id, { cols: -1, rows: 37 }), /dimensions/);
    await assert.rejects(request("write", id, { data: "x", encoding: "invalid" }), /encoding/);

    await request("close", id);
    await waitFor(() => exits.has(id), "Closing must terminate the shell");
    await assert.rejects(request("write", id, { data: "x" }), /does not exist|exited/);
    await request("close", id);

    const nextId = randomUUID();
    const next = await request("create", nextId, { cwd: directory });
    const workerExit = once(worker, "exit");
    worker.postMessage({ action: "shutdown" });
    const [exitCode] = await workerExit;
    assert.equal(exitCode, 0);
    await waitFor(() => {
      try {
        process.kill(next.pid, 0);
        return false;
      } catch (error) {
        return error.code === "ESRCH";
      }
    }, "Shutting down must clean up live shells");
    worker = null;
    console.log(
      "Terminal integration passed: input, output, cwd, resize, validation, close, and shutdown.",
    );
  } catch (error) {
    result = 1;
    console.error(error);
    worker?.postMessage({ action: "shutdown" });
    if (worker) await Promise.race([once(worker, "exit"), delay(2000)]);
    worker?.kill();
  } finally {
    for (const callback of pending.values()) clearTimeout(callback.timer);
    rmSync(directory, { recursive: true, force: true });
    app.exit(result);
  }
}

void run();
