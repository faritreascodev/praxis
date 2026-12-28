import { test } from "node:test";
import assert from "node:assert/strict";
import {
  operation,
  apply,
  complete,
  rebuild,
  headers,
  resolveConflict,
  type Local,
} from "../app/offline/operations.ts";
import type { Data } from "../app/model.ts";
import { offlineSearch } from "../app/offline/search.ts";
function fresh(): Local {
  return {
    data: complete({
      owner: "user@space",
      expires: "",
      events: [],
      notes: [],
      tasks: [],
      journal: [],
      projects: [],
      connections: [],
    } as unknown as Data),
    queue: [],
    confirmed: 0,
    positions: [],
  };
}
test("replay preserves dependencies and does not duplicate resources", () => {
  const local = fresh();
  const project = operation(local.data, "projects", "POST", { name: "Atlas" });
  const task = operation(local.data, "tasks", "POST", {
    title: "Diseño",
    project: project.id,
    state: "todo",
  });
  local.queue = [project, task];
  rebuild(local, fresh().data);
  rebuild(local, local.data);
  assert.equal(local.data.tasks.length, 1);
  assert.equal(local.data.tasks[0].project, local.data.projects[0].id);
  assert.equal(headers(local.data.owner, task)["X-Praxis-Id"], task.id);
  assert.deepEqual(
    offlineSearch(local.data, {
      q: "diseño -cancelado",
      project: project.id,
      state: "todo",
    }).items.map((i) => i.id),
    [task.id],
  );
});
for (const choice of ["server", "mine", "copy"] as const)
  test("conflict with subsequent edits: " + choice, () => {
    const local = fresh();
    const change = operation(local.data, "notes/n", "PUT", {
      title: "Uno",
      revision: 2,
    });
    const latest = operation(local.data, "notes/n", "PUT", {
      title: "Dos",
      revision: 3,
    });
    const other = operation(local.data, "journal", "POST", { title: "Pago" });
    local.queue = [change, other, latest];
    local.blocked = { change, remote: { revision: 9 }, code: 409 };
    resolveConflict(local, choice);
    assert.equal(local.queue.at(-1), other);
    assert.equal(local.blocked, undefined);
    if (choice === "server") assert.equal(local.queue.length, 1);
    else {
      const next = local.queue[0];
      assert.equal(next.body.title, choice === "mine" ? "Dos" : "Dos (copia)");
      assert.equal(next.body.revision, choice === "mine" ? 9 : undefined);
      assert.equal(next.method, choice === "mine" ? "PUT" : "POST");
      assert.equal(next.body.requestId, next.key);
    }
  });
test("a project used by pending tasks cannot be discarded", () => {
  const local = fresh();
  const change = operation(local.data, "projects", "POST", { name: "Atlas" });
  local.queue = [
    change,
    operation(local.data, "tasks", "POST", { project: change.id }),
  ];
  local.blocked = { change, code: 409 };
  assert.throws(() => resolveConflict(local, "server"));
  resolveConflict(local, "rename", "Otro");
  assert.equal(local.queue[0].id, change.id);
  assert.equal(local.queue[0].body.name, "Otro");
});
test("a changed link is conditional on its last known label", () => {
  const local = fresh();
  const edge = operation(local.data, "connections", "PUT", {
    source: "b",
    target: "a",
    label: "Guía",
  });
  apply(local, edge);
  const remove = operation(local.data, "connections/a/b", "DELETE", {});
  assert.equal(remove.previous, "Guía");
  apply(local, remove);
  assert.deepEqual(local.data.connections, []);
});
