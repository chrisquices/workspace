import assert from "node:assert/strict";
import { test } from "node:test";
import { useTerminalWidgets } from "../../resources/js/composables/useTerminalWidgets.ts";

test("adding appends independent sheet terminals", function () {
  const widgets = useTerminalWidgets(async function () {});
  assert.deepEqual(widgets.state.widgets, []);
  const first = widgets.addSheetTerminal();
  const second = widgets.addSheetTerminal();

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
});

test("renaming updates only the selected terminal without restarting sessions", function () {
  let closes = 0;
  const widgets = useTerminalWidgets(async function () {
    closes++;
  });
  const first = widgets.addSheetTerminal();
  widgets.addSheetTerminal();

  assert.equal(widgets.rename(first, "  Server logs  "), true);
  assert.deepEqual(
    widgets.state.widgets.map(function (widget) {
      return widget.name;
    }),
    ["Server logs", "Terminal"],
  );
  assert.equal(closes, 0);
  assert.equal(widgets.rename(first, "   "), false);
  assert.equal(widgets.state.widgets[0].name, "Server logs");
  assert.equal(widgets.rename(-99, "Missing"), false);
});

test("reopening the sheet preserves its terminals, names, and sessions", function () {
  let closes = 0;
  const widgets = useTerminalWidgets(async function () {
    closes++;
  });
  widgets.initializeSheet();
  const first = widgets.sheetWidgets.value[0].id;
  const second = widgets.addSheetTerminal();
  widgets.rename(first, "Server");

  widgets.initializeSheet();

  assert.deepEqual(
    widgets.sheetWidgets.value.map(function (widget) {
      return { id: widget.id, name: widget.name };
    }),
    [
      { id: first, name: "Server" },
      { id: second, name: "Terminal" },
    ],
  );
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
  const first = widgets.addSheetTerminal();
  const second = widgets.addSheetTerminal();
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
});

test("a failed close preserves the terminal for retry", async function () {
  let fail = true;
  const widgets = useTerminalWidgets(async function () {
    if (fail) throw new Error("Connection interrupted");
  });
  const id = widgets.addSheetTerminal();
  await assert.rejects(widgets.close(id), /Connection interrupted/);
  assert.equal(
    widgets.state.widgets.find(function (widget) {
      return widget.id === id;
    }).closing,
    false,
  );
  fail = false;
  await widgets.close(id);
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
  const id = widgets.addSheetTerminal();
  await widgets.close(id);
  await widgets.close(id);
  assert.equal(widgets.state.widgets.length, 0);
  assert.deepEqual(calls, [id]);
  const next = widgets.addSheetTerminal();
  assert.ok(next < id);
});

test("the sheet starts with one terminal only on first opening and stays empty after closing it", async function () {
  const widgets = useTerminalWidgets(async function () {});
  assert.equal(widgets.sheetWidgets.value.length, 0);

  widgets.initializeSheet();
  const first = widgets.sheetWidgets.value[0];
  widgets.initializeSheet();

  assert.equal(widgets.sheetWidgets.value.length, 1);
  assert.equal(first.name, "Terminal");
  await widgets.close(first.id);
  widgets.initializeSheet();
  assert.equal(widgets.sheetWidgets.value.length, 0);
  assert.equal(widgets.canAddSheetTerminal.value, true);
});

test("the sheet limits additions to four and releases a slot only after closing finishes", async function () {
  let finish;
  const widgets = useTerminalWidgets(function () {
    return new Promise(function (resolve) {
      finish = resolve;
    });
  });
  const ids = Array.from({ length: 4 }, function () {
    return widgets.addSheetTerminal();
  });

  assert.equal(widgets.canAddSheetTerminal.value, false);
  assert.equal(widgets.addSheetTerminal(), null);
  assert.deepEqual(
    widgets.sheetWidgets.value.map(function (widget) {
      return widget.id;
    }),
    ids,
  );
  assert.equal(new Set(ids).size, 4);

  const closing = widgets.close(ids[1]);
  assert.equal(widgets.addSheetTerminal(), null);
  finish();
  await closing;
  assert.equal(widgets.canAddSheetTerminal.value, true);
  const replacement = widgets.addSheetTerminal();
  assert.ok(replacement < ids[3]);
  assert.deepEqual(
    widgets.sheetWidgets.value.map(function (widget) {
      return widget.id;
    }),
    [ids[0], ids[2], ids[3], replacement],
  );
  assert.equal(widgets.canAddSheetTerminal.value, false);
});

test("sheet names can be edited independently and failed closes preserve the terminal and limit", async function () {
  const widgets = useTerminalWidgets(async function () {
    throw new Error("Shell unavailable");
  });
  const ids = Array.from({ length: 4 }, function () {
    return widgets.addSheetTerminal();
  });

  assert.equal(widgets.rename(ids[0], "  Server  "), true);
  assert.equal(widgets.rename(ids[0], "  "), false);
  await assert.rejects(widgets.close(ids[0]), /Shell unavailable/);

  assert.deepEqual(
    widgets.sheetWidgets.value.map(function (widget) {
      return widget.name;
    }),
    ["Server", "Terminal", "Terminal", "Terminal"],
  );
  assert.equal(widgets.sheetWidgets.value[0].closing, false);
  assert.equal(widgets.canAddSheetTerminal.value, false);
  assert.equal(widgets.addSheetTerminal(), null);
});
