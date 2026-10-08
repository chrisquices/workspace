import assert from "node:assert/strict";
import { test } from "node:test";
import { http, HttpResponseError } from "@inertiajs/core";
import { effectScope } from "vue";
import { useChatMessage } from "../../resources/js/composables/useChatMessage.ts";
import { handleChatTyping } from "../../resources/js/composables/chatKeyboard.ts";

function setup(t) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const previous = http.getClient();
  const requests = [];
  http.setClient({ request(config) {
    const pending = Promise.withResolvers();
    requests.push({ ...pending, config });

    return pending.promise;
  } });
  const scope = effectScope();
  const left = scope.run(useChatMessage);
  const right = scope.run(useChatMessage);
  t.after(function () {
    left.dispose();
    right.dispose();
    scope.stop();
    http.setClient(previous);
  });
  Object.assign(left.form, { id: "msg_left", text: "Left draft", projectId: "project-left" });
  Object.assign(right.form, { id: "msg_right", text: "Right draft", projectId: "project-right" });

  return { left, right, requests };
}

function response(data, status = 200) {
  return { data: JSON.stringify(data), status, headers: {} };
}

test("simultaneous sends keep drafts, uploads, processing and validation errors independent", async function (t) {
  const { left, right, requests } = setup(t);
  const file = new File(["image"], "left.png", { type: "image/png" });
  left.form.files = [file];
  const sendingLeft = left.submit("/agent/ses_left/messages");
  const sendingRight = right.submit("/agent/ses_right/messages");
  assert.equal(left.form.processing, true);
  assert.equal(right.form.processing, true);
  assert.equal(requests[0].config.data.get("files[]").name, file.name);
  assert.equal(await requests[0].config.data.get("files[]").text(), await file.text());
  assert.equal(JSON.parse(requests[1].config.data).text, "Right draft");
  requests[1].resolve(response({ conversationId: "ses_right", messageId: "msg_right" }));
  assert.deepEqual(await sendingRight, { conversationId: "ses_right", messageId: "msg_right" });
  assert.equal(right.form.text, "");
  assert.equal(left.form.processing, true);
  requests[0].reject(new HttpResponseError("Invalid", response({ errors: { text: ["Agent is busy"] } }, 422)));
  assert.equal(await sendingLeft, undefined);
  assert.equal(left.form.text, "Left draft");
  assert.equal(left.form.files[0], file);
  assert.equal(left.form.id, "msg_left");
  assert.equal(left.form.errors.text, "Agent is busy");
  assert.deepEqual(right.form.errors, {});
});

test("a failed first send keeps its new conversation ID and draft for retry", async function (t) {
  const { left, right, requests } = setup(t);
  const sending = left.submit("/agent");
  requests[0].reject(new HttpResponseError("Unavailable", response({ conversationId: "ses_created" }, 502)));
  assert.equal(await sending, undefined);
  assert.equal(left.pendingConversationId.value, "ses_created");
  assert.equal(left.form.id, "msg_left");
  assert.equal(left.form.text, "Left draft");
  assert.equal(right.pendingConversationId.value, null);
  const retry = left.submit(`/agent/${left.pendingConversationId.value}/messages`);
  requests[1].resolve(response({ conversationId: "ses_created", messageId: "msg_left" }));
  assert.equal((await retry).conversationId, "ses_created");
  assert.equal(left.pendingConversationId.value, null);
  assert.equal(left.form.text, "");
  assert.equal(right.form.text, "Right draft");
});

test("creation and network failures preserve data without inventing a conversation", async function (t) {
  const { left, requests } = setup(t);
  const sending = left.submit("/agent");
  requests[0].reject(new Error("Network unavailable"));
  assert.equal(await sending, undefined);
  assert.equal(left.pendingConversationId.value, null);
  assert.equal(left.form.text, "Left draft");
  assert.ok(left.form.errors.text);
  assert.equal(left.form.processing, false);
});

test("duplicate submissions are ignored and an unmounted composer's late result is not delivered", async function (t) {
  const { left, right, requests } = setup(t);
  const sending = left.submit("/agent/ses_left/messages/msg_original/edit");
  assert.equal(await left.submit("/agent/ses_left/messages/msg_original/edit"), undefined);
  assert.equal(requests.length, 1);
  left.dispose();
  assert.equal(requests[0].config.signal.aborted, true);
  requests[0].resolve(response({ conversationId: "ses_left", messageId: "msg_left" }));
  assert.equal(await sending, undefined);
  assert.equal(left.form.text, "Left draft");
  assert.equal(right.form.text, "Right draft");
});

test("background typing reaches only the focused composer and respects interactive targets", function (t) {
  class Element {
    isContentEditable = false;
    interactive = false;
    closest() {
 return this.interactive; 
}
  }
  const previous = globalThis.HTMLElement;
  globalThis.HTMLElement = Element;
  t.after(function () {
 globalThis.HTMLElement = previous; 
});
  const target = new Element();
  const event = { key: "x", target, defaultPrevented: false, preventDefault() {
 this.defaultPrevented = true; 
} };
  function input() {
    return { value: "", disabled: false, focuses: 0, events: 0, focus() {
 this.focuses++; 
}, setRangeText(key) {
 this.value += key; 
}, dispatchEvent() {
 this.events++; 
} };
  }
  const left = input();
  const right = input();
  handleChatTyping(event, false, left);
  handleChatTyping(event, true, right);
  assert.equal(left.value, "");
  assert.equal(right.value, "x");
  assert.equal(right.focuses, 1);
  assert.equal(right.events, 1);
  target.interactive = true;
  handleChatTyping({ ...event, defaultPrevented: false }, true, left);
  assert.equal(left.value, "");
  target.interactive = false;
  handleChatTyping({ ...event, defaultPrevented: false, metaKey: true }, true, left);
  assert.equal(left.value, "");
});
