import assert from "node:assert/strict";
import { test } from "node:test";
import { useChatPanels } from "../../resources/js/composables/useChatPanels.ts";

function deferred() {
  return Promise.withResolvers();
}

function snapshot(id, projectId = "project-a", messageId = id) {
  return {
    conversationId: id,
    projectId: projectId,
    conversation: { data: { turns: [{ id: messageId, status: "completed", user: { id: messageId } }] } },
  };
}

function workspace(t, load, loadProjects = async function () {
 return []; 
}) {
  const chats = useChatPanels([
    { id: "project-a", name: "A", conversations: [] },
    { id: "project-b", name: "B", conversations: [] },
  ], load, loadProjects);
  t.after(chats.dispose);

  return chats;
}

async function settle() {
  await Promise.resolve();
  await Promise.resolve();
}

test("both panels start as independent new chats and only selection triggers a read", async function (t) {
  const requests = [];
  const chats = workspace(t, async function (id) {
    requests.push(id);

    return snapshot(id);
  });
  chats.left.resume();
  chats.right.resume();
  assert.equal(chats.left.state.conversationId, null);
  assert.equal(chats.right.state.conversationId, null);
  assert.equal(chats.left.state.conversation, null);
  assert.equal(chats.right.state.conversation, null);
  assert.equal(chats.focusedPanelId.value, "left");
  assert.deepEqual(requests, []);
  chats.right.select("project-b");
  chats.focus("right");
  assert.equal(chats.left.state.projectId, "project-a");
  assert.equal(chats.left.state.conversationId, null);
  assert.equal(chats.right.state.projectId, "project-b");
  assert.equal(chats.focusedPanelId.value, "right");
  chats.right.select("project-b", "ses_right");
  await settle();
  assert.deepEqual(requests, ["ses_right"]);
  assert.equal(chats.left.state.conversation, null);
  assert.equal(chats.right.state.conversation.data.turns[0].id, "ses_right");
});

test("concurrent reads and late responses cannot replace another panel or a newer selection", async function (t) {
  const requests = [];
  const chats = workspace(t, function (id, signal) {
    const response = deferred();
    requests.push({ id, signal, ...response });

    return response.promise;
  });
  chats.left.select("project-a", "ses_left");
  chats.left.resume();
  chats.right.select("project-b", "ses_right");
  chats.right.resume();
  chats.left.select("project-a", "ses_next");
  assert.equal(requests[0].signal.aborted, true);
  assert.equal(requests[1].signal.aborted, false);
  requests[2].resolve(snapshot("ses_next"));
  requests[1].resolve(snapshot("ses_right", "project-b"));
  await settle();
  requests[0].resolve(snapshot("ses_left"));
  await settle();
  assert.equal(chats.left.state.conversation.data.turns[0].id, "ses_next");
  assert.equal(chats.right.state.conversation.data.turns[0].id, "ses_right");
});

test("polling waits for each response and stops on deactivation and disposal", async function (t) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const requests = [];
  const chats = workspace(t, function (id, signal) {
    const response = deferred();
    requests.push({ id, signal, ...response });

    return response.promise;
  });
  chats.left.select("project-a", "ses_left");
  chats.left.resume();
  t.mock.timers.tick(10000);
  assert.equal(requests.length, 1);
  requests[0].resolve(snapshot("ses_left"));
  await settle();
  t.mock.timers.tick(2000);
  assert.equal(requests.length, 2);
  chats.left.pause();
  assert.equal(requests[1].signal.aborted, true);
  requests[1].resolve(snapshot("ses_left", "wrong-project"));
  await settle();
  t.mock.timers.tick(10000);
  assert.equal(requests.length, 2);
  assert.equal(chats.left.state.projectId, "project-a");
  chats.left.resume();
  assert.equal(requests.length, 3);
  chats.dispose();
  requests[2].resolve(snapshot("ses_left", "wrong-project"));
  await settle();
  assert.equal(chats.left.state.projectId, "project-a");
});

test("a failed read preserves the other conversation and retries without losing the selection", async function (t) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let fail = true;
  const chats = workspace(t, async function (id) {
    if (id === "ses_right" && fail) throw new Error("Offline");

    return snapshot(id, "project-b");
  });
  chats.left.select("project-a", "ses_left");
  chats.left.resume();
  await settle();
  chats.right.select("project-b", "ses_right");
  chats.right.resume();
  await settle();
  assert.ok(chats.right.state.error);
  assert.equal(chats.right.state.loading, false);
  assert.equal(chats.left.state.conversation.data.turns[0].id, "ses_left");
  fail = false;
  t.mock.timers.tick(2000);
  await settle();
  assert.equal(chats.right.state.error, "");
  assert.equal(chats.right.state.conversationId, "ses_right");
});

test("new chat, edit and retry results update only their originating selection", function (t) {
  const chats = workspace(t, async function (id) {
 return snapshot(id); 
});
  const revision = chats.right.state.revision;
  chats.right.messageSent({ conversationId: "ses_created", messageId: "msg_first" }, revision);
  assert.equal(chats.right.state.conversationId, "ses_created");
  assert.equal(chats.right.state.pendingMessageId, "msg_first");
  chats.left.messageSent({ conversationId: "ses_left", messageId: "msg_edited" }, chats.left.state.revision);
  assert.equal(chats.right.state.pendingMessageId, "msg_first");
  chats.right.select("project-b", "ses_next");
  chats.right.messageSent({ conversationId: "ses_created", messageId: "msg_retry" }, revision);
  assert.equal(chats.right.state.conversationId, "ses_next");
  assert.equal(chats.right.state.pendingMessageId, undefined);
  assert.equal(chats.left.state.pendingMessageId, "msg_edited");
});

test("a read clears pending activity only once its submitted message appears", async function (t) {
  const chats = workspace(t, async function (id) {
 return snapshot(id, "project-a", "msg_sent"); 
});
  chats.left.messageSent({ conversationId: "ses_left", messageId: "msg_sent" }, 0);
  chats.left.resume();
  await settle();
  assert.equal(chats.left.state.pendingMessageId, undefined);
});

test("overlapping metadata changes discard stale lists without changing either chat", async function (t) {
  const requests = [];
  const chats = workspace(t, async function (id) {
 return snapshot(id); 
}, function () {
    const response = deferred();
    requests.push(response);

    return response.promise;
  });
  chats.left.select("project-a", "ses_left");
  chats.right.select("project-b", "ses_right");
  const first = chats.refreshProjects();
  await chats.refreshProjects();
  requests[0].resolve([{ id: "stale", conversations: [] }]);
  await first;
  assert.equal(chats.metadata.projects[0].id, "project-a");
  requests[1].resolve([{ id: "project-b", conversations: [{ id: "ses_right", title: "Renamed", isPinned: true }] }]);
  await settle();
  assert.equal(chats.metadata.projects[0].conversations[0].title, "Renamed");
  assert.equal(chats.metadata.projects[0].conversations[0].isPinned, true);
  assert.equal(chats.left.state.conversationId, "ses_left");
  assert.equal(chats.right.state.conversationId, "ses_right");
});

test("metadata failures preserve the last sidebar list and both selections", async function (t) {
  const chats = workspace(t, async function (id) {
 return snapshot(id); 
}, async function () {
 throw new Error("Offline"); 
});
  chats.left.select("project-a", "ses_left");
  await chats.refreshProjects();
  assert.ok(chats.metadata.error);
  assert.equal(chats.metadata.projects.length, 2);
  assert.equal(chats.left.state.conversationId, "ses_left");
  assert.equal(chats.right.state.conversationId, null);
});
