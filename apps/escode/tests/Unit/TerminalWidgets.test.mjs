import assert from "node:assert/strict";
import { test } from "node:test";
import { useTerminalWidgets } from "../../resources/js/composables/useTerminalWidgets.ts";

function createWidgets(closeSession = async function () {}, restartSession = async function () {}) {
  return useTerminalWidgets(closeSession, restartSession);
}

await test("adding appends independent sheet terminals", function () {
  const widgets = createWidgets(async function () {});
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

await test("renaming updates only the selected terminal without restarting sessions", function () {
  let closes = 0;
  const widgets = createWidgets(async function () {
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

await test("reopening the sheet preserves its terminals, names, and sessions", function () {
  let closes = 0;
  const widgets = createWidgets(async function () {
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

await test("closing waits for shell cleanup, prevents duplicate closes, and removes only that terminal", async function () {
  let finish;
  const calls = [];
  const widgets = createWidgets(function (id) {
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

await test("a failed close preserves the terminal for retry", async function () {
  let fail = true;
  const widgets = createWidgets(async function () {
    if (fail) throw new Error("Connection interrupted");
  });
  const id = widgets.addSheetTerminal();
  widgets.addSheetTerminal();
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

await test("closing the last terminal restarts it in place without changing its name or ID", async function () {
  const closes = [];
  const restarts = [];
  let finish;
  const widgets = createWidgets(
    async function (id) {
      closes.push(id);
    },
    function (id) {
      restarts.push(id);

      return new Promise(function (resolve) {
        finish = resolve;
      });
    },
  );
  widgets.initializeSheet();
  const widget = widgets.sheetWidgets.value[0];
  widgets.rename(widget.id, "Server");

  const restarting = widgets.close(widget.id);
  await widgets.close(widget.id);
  widgets.initializeSheet();
  assert.equal(widgets.sheetWidgets.value.length, 1);
  assert.equal(widgets.sheetWidgets.value[0], widget);
  assert.equal(widget.closing, true);
  finish();
  await restarting;

  assert.deepEqual(closes, []);
  assert.deepEqual(restarts, [widget.id]);
  assert.equal(widget.name, "Server");
  assert.equal(widget.closing, false);
  assert.equal(widgets.canAddSheetTerminal.value, true);
});

await test("a failed last-terminal restart leaves it available to retry", async function () {
  let fail = true;
  const widgets = createWidgets(undefined, async function () {
    if (fail) throw new Error("Restart failed");
  });
  widgets.initializeSheet();
  const widget = widgets.sheetWidgets.value[0];

  await assert.rejects(widgets.close(widget.id), /Restart failed/);

  assert.equal(widgets.sheetWidgets.value[0], widget);
  assert.equal(widget.closing, false);
  fail = false;
  await widgets.close(widget.id);
  assert.equal(widgets.sheetWidgets.value.length, 1);
});

await test("simultaneous closes preserve and restart the last terminal", async function () {
  let finishClose;
  const restarts = [];
  const widgets = createWidgets(
    function () {
      return new Promise(function (resolve) {
        finishClose = resolve;
      });
    },
    async function (id) {
      restarts.push(id);
    },
  );
  const first = widgets.addSheetTerminal();
  const last = widgets.addSheetTerminal();

  const closing = widgets.close(first);
  await widgets.close(last);
  finishClose();
  await closing;

  assert.deepEqual(
    widgets.sheetWidgets.value.map(function (widget) {
      return widget.id;
    }),
    [last],
  );
  assert.deepEqual(restarts, [last]);
});

await test("the sheet limits additions to four and releases a slot only after closing finishes", async function () {
  let finish;
  const widgets = createWidgets(function () {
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

await test("sheet names can be edited independently and failed closes preserve the terminal and limit", async function () {
  const widgets = createWidgets(async function () {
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
