import assert from "node:assert/strict";
import { test } from "node:test";
import { useTerminalWidgets } from "../../resources/js/composables/useTerminalWidgets.ts";

test("adding appends independent terminals and opens the newest one", function () {
  const widgets = useTerminalWidgets(async function () {});
  assert.deepEqual(widgets.state.widgets, []);
  assert.equal(widgets.state.activeId, null);
  const first = widgets.add();
  const second = widgets.add();

  assert.deepEqual(
    widgets.state.widgets.map(function (widget) {
      return widget.id;
    }),
    [first, second],
  );
  assert.notEqual(first, second);
  assert.equal(first, -1);
  assert.deepEqual(
    widgets.state.widgets.map(function (widget) {
      return widget.name;
    }),
    ["Terminal", "Terminal"],
  );
  assert.ok(second < first);
  assert.equal(widgets.state.activeId, second);
});

test("renaming updates only the selected terminal without restarting or changing selection", function () {
  let closes = 0;
  const widgets = useTerminalWidgets(async function () {
    closes++;
  });
  const first = widgets.add();
  const second = widgets.add();

  assert.equal(widgets.rename(first, "  Server logs  "), true);
  assert.deepEqual(
    widgets.state.widgets.map(function (widget) {
      return widget.name;
    }),
    ["Server logs", "Terminal"],
  );
  assert.equal(widgets.state.activeId, second);
  assert.equal(closes, 0);
  assert.equal(widgets.rename(first, "   "), false);
  assert.equal(widgets.state.widgets[0].name, "Server logs");
  assert.equal(widgets.rename(-99, "Missing"), false);
});

test("hiding or switching preserves sessions and a stale dismissal cannot hide the new terminal", function () {
  let closes = 0;
  const widgets = useTerminalWidgets(async function () {
    closes++;
  });
  const first = widgets.add();
  const second = widgets.add();
  widgets.setOpen(first, false);
  assert.equal(widgets.state.activeId, second);
  widgets.toggle(second);
  assert.equal(widgets.state.activeId, null);
  widgets.toggle(first);
  assert.equal(widgets.state.activeId, first);
  assert.equal(widgets.state.widgets.length, 2);
  assert.equal(closes, 0);
});

test("closing waits for shell cleanup, prevents duplicate closes, and removes only that terminal", async function () {
  let finish;
  const calls = [];
  const widgets = useTerminalWidgets(function (id) {
    calls.push(id);

    return new Promise(function (resolve) {
      finish = resolve;
    });
  });
  const first = widgets.add();
  const second = widgets.add();
  const closing = widgets.close(first);
  await widgets.close(first);
  assert.equal(
    widgets.state.widgets.find(function (widget) {
      return widget.id === first;
    }).closing,
    true,
  );
  assert.deepEqual(calls, [first]);
  finish();
  await closing;
  assert.deepEqual(
    widgets.state.widgets.map(function (widget) {
      return widget.id;
    }),
    [second],
  );
  assert.equal(widgets.state.activeId, second);
});

test("a failed close preserves the terminal for retry", async function () {
  let fail = true;
  const widgets = useTerminalWidgets(async function () {
    if (fail) throw new Error("Connection interrupted");
  });
  const id = widgets.add();
  await assert.rejects(widgets.close(id), /Connection interrupted/);
  assert.equal(widgets.state.activeId, id);
  assert.equal(
    widgets.state.widgets.find(function (widget) {
      return widget.id === id;
    }).closing,
    false,
  );
  fail = false;
  await widgets.close(id);
  assert.equal(widgets.state.activeId, null);
  assert.equal(
    widgets.state.widgets.some(function (widget) {
      return widget.id === id;
    }),
    false,
  );
});

test("all terminals can be removed and adding again never reuses an old session", async function () {
  const calls = [];
  const widgets = useTerminalWidgets(async function (id) {
    calls.push(id);
  });
  const id = widgets.add();
  await widgets.close(id);
  await widgets.close(id);
  assert.equal(widgets.state.widgets.length, 0);
  assert.deepEqual(calls, [id]);
  const next = widgets.add();
  assert.ok(next < id);
  assert.equal(widgets.state.activeId, next);
});
