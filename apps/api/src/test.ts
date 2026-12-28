import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { connect } from "./db.ts";
import { app } from "./app.ts";
import { provision } from "./auth.ts";
test("persistencia, planificación, aislamiento y cierre", async () => {
  const path = await mkdtemp(join(tmpdir(), "praxis-"));
  let db = await connect("", path);
  const origin = { Origin: "http://localhost:3100" };
  const base = "/api/v1/";
  const a = { email: "a@example.org", password: crypto.randomUUID() },
    b = { ...a, email: "b@example.org" };
  try {
    await provision(db, a);
    await provision(db, b);
    let server = app(db);
    const login = async (user: typeof a) => {
      const agent = request.agent(server);
      await agent
        .post(base + "login")
        .set(origin)
        .send(user)
        .expect(204);
      return agent;
    };
    await request(server)
      .get(base + "workspace")
      .expect(401);
    await request(server)
      .post(base + "login")
      .send(a)
      .expect(403);
    await request(server)
      .post(base + "login")
      .set(origin)
      .send({ ...a, password: crypto.randomUUID() })
      .expect(401);
    const alice = await login(a);
    const project = (
      await alice
        .post(base + "projects")
        .set(origin)
        .send({ name: "A" })
        .expect(201)
    ).body.id;
    const task = { title: "Estudio", day: null, state: "inbox", project: null };
    const id = (
      await alice
        .post(base + "tasks")
        .set(origin)
        .send(task)
        .expect(201)
    ).body.id;
    const planned = { ...task, day: "2027-02-01", state: "doing", project };
    await alice
      .put(base + "tasks/" + id)
      .set(origin)
      .send(planned)
      .expect(200);
    await alice
      .post(base + "tasks")
      .set(origin)
      .send({ ...task, title: " " })
      .expect(400);
    const bob = await login(b);
    const n = {
      title: "Notas",
      body: "Contenido",
      notebook: "Ideas",
      pinned: false,
      links: [],
      project,
    };
    const first = (
      await alice
        .post(base + "notes")
        .set(origin)
        .send(n)
        .expect(201)
    ).body.id;
    const second = (
      await alice
        .post(base + "notes")
        .set(origin)
        .send({ ...n, links: [first] })
        .expect(201)
    ).body.id;
    await bob
      .post(base + "notes")
      .set(origin)
      .send({ ...n, project: null, links: [first] })
      .expect(404);
    await bob
      .post(base + "tasks")
      .set(origin)
      .send({ ...task, note: first })
      .expect(404);
    await bob
      .put(base + "notes/" + first)
      .set(origin)
      .send({ ...n, project: null, revision: 1 })
      .expect(404);
    const ev = {
      title: "Lectura",
      project,
      day: "2027-02-01",
      starts: "08:30",
      ends: "09:30",
    };
    await alice
      .post(base + "events")
      .set(origin)
      .send(ev)
      .expect(201);
    await alice
      .post(base + "events")
      .set(origin)
      .send({ ...ev, ends: "08:20" })
      .expect(400);
    const j = {
      title: "Libro",
      project,
      day: ev.day,
      debit: "Gastos",
      credit: "Caja",
      cents: 500,
    };
    await alice
      .post(base + "journal")
      .set(origin)
      .send(j)
      .expect(201);
    await alice
      .post(base + "journal")
      .set(origin)
      .send({ ...j, credit: "Gastos" })
      .expect(400);
    const mine = (await alice.get(base + "workspace")).body;
    assert.deepEqual(
      mine.notes.find((x: { id: string }) => x.id === second).links,
      [first],
    );
    assert.equal(mine.events[0].starts, ev.starts);
    assert.equal(mine.journal[0].cents, 500);
    const search = base + "search";
    const hits = await alice
      .get(search)
      .query({ q: "contenido", notebook: "Ideas", project })
      .expect(200);
    assert.equal(hits.body.items.length, 2);
    assert.equal(
      (await bob.get(search).query({ q: "contenido" })).body.items.length,
      0,
    );
    assert.equal(
      (
        await alice
          .get(search)
          .query({ q: "LECTÚRA", from: ev.day, to: ev.day, kind: "events" })
      ).body.items[0].id,
      mine.events[0].id,
    );
    assert.equal(
      (await alice.get(search).query({ q: "estudio", state: "doing" })).body
        .items[0].id,
      id,
    );
    await alice
      .get(search)
      .query({ from: "2027-04-30", to: ev.day })
      .expect(400);
    const structured = {
      ...n,
      blocks: [
        { type: "heading", text: "Diseño" },
        { type: "check", checked: true, text: "Leer" },
      ],
    };
    await alice
      .put(base + "notes/" + second)
      .set(origin)
      .send({ ...structured, revision: 1 })
      .expect(200);
    const saved = (await alice.get(base + "workspace")).body.notes.find(
      (x: { id: string }) => x.id === second,
    );
    assert.equal(saved.body, "## Diseño\n\n☑ Leer");
    assert.deepEqual(saved.blocks, structured.blocks);
    await alice
      .put(base + "notes/" + second)
      .set(origin)
      .send({ ...n, revision: 2, blocks: [{ type: "invalid", text: "x" }] })
      .expect(400);
    const pathEdge = base + "connections";
    const ids = [project, id, first, mine.events[0].id, mine.journal[0].id];
    const pair = { source: first, target: id, label: "Fuente" };
    for (const [i, source] of ids.entries()) {
      await alice
        .put(pathEdge)
        .set(origin)
        .send({ source, target: ids[(i + 1) % ids.length], label: "Contexto" })
        .expect(204);
    }
    await alice.put(pathEdge).set(origin).send(pair).expect(204);
    const stale = {
      "X-Praxis-Link": encodeURIComponent(JSON.stringify("Anterior")),
    };
    await alice
      .put(pathEdge)
      .set(origin)
      .set(stale)
      .send({ ...pair, label: "Nueva" })
      .expect(409);
    await alice
      .delete(pathEdge + "/" + first + "/" + id)
      .set(origin)
      .set(stale)
      .expect(409);
    await alice
      .put(pathEdge)
      .set(origin)
      .send({ ...pair, target: first })
      .expect(400);
    await bob.put(pathEdge).set(origin).send(pair).expect(404);
    await bob
      .delete(pathEdge + "/" + first + "/" + id)
      .set(origin)
      .expect(404);
    assert.equal(
      (await alice.get(base + "workspace")).body.connections.length,
      5,
    );
    await alice
      .delete(pathEdge + "/" + id + "/" + first)
      .set(origin)
      .expect(204);
    assert.deepEqual((await bob.get(base + "workspace")).body.connections, []);

    assert.deepEqual((await bob.get(base + "workspace")).body.notes, []);
    await alice
      .put(base + "notes/" + second)
      .set(origin)
      .send({ ...n, revision: 2 })
      .expect(200);
    assert.deepEqual(
      (await alice.get(base + "workspace")).body.notes[0].links,
      [],
    );

    await bob
      .put(base + "tasks/" + id)
      .set(origin)
      .send(task)
      .expect(404);
    await bob
      .post(base + "tasks")
      .set(origin)
      .send(planned)
      .expect(404);
    assert.equal((await bob.get(base + "workspace")).body.tasks.length, 0);
    const syncId = crypto.randomUUID();
    const headers = {
      ...origin,
      "X-Praxis-Owner": mine.owner,
      "X-Praxis-Id": syncId,
      "X-Praxis-Op": crypto.randomUUID(),
    };
    await bob
      .post(base + "journal")
      .set(headers)
      .send(j)
      .expect(401);
    for (let i = 0; i < 2; i++)
      await alice
        .post(base + "journal")
        .set(headers)
        .send(j)
        .expect(201);
    assert.equal((await alice.get(base + "workspace")).body.journal.length, 2);
    const eventPath = base + "events/" + mine.events[0].id;
    const editHeaders = { ...headers, "X-Praxis-Revision": "1" };
    for (let i = 0; i < 2; i++)
      assert.equal(
        (
          await alice
            .put(eventPath)
            .set(editHeaders)
            .send({ ...ev, title: "Cita" })
            .expect(200)
        ).body.revision,
        2,
      );
    await alice
      .put(eventPath)
      .set({ ...editHeaders, "X-Praxis-Op": crypto.randomUUID() })
      .send(ev)
      .expect(409);
    await bob.put(eventPath).set(origin).send(ev).expect(404);
    const sameProject = await alice
      .post(base + "projects")
      .set({ ...headers, "X-Praxis-Id": crypto.randomUUID() })
      .send({ name: "Guardado local" })
      .expect(201);
    assert.ok(sameProject.body.id);

    const layout = base + "graph/positions";
    const pos = { id: first, x: 13.5, y: -12 };
    await alice.put(layout).set(origin).send([pos]).expect(204);
    await bob.put(layout).set(origin).send([pos]).expect(404);
    await alice.put(layout).set(origin).send([pos, pos]).expect(400);
    await alice
      .put(layout)
      .set(origin)
      .send([
        { ...pos, x: 16 },
        { ...pos, id: crypto.randomUUID() },
      ])
      .expect(404);
    assert.deepEqual((await alice.get(layout)).body, [pos]);
    assert.deepEqual((await bob.get(layout)).body, []);

    const url = base + "notes/" + second;
    const history = url + "/versions";
    const list = (await alice.get(history).expect(200)).body.items;
    assert.deepEqual(
      list.map((v: { revision: number }) => v.revision),
      [3, 2, 1],
    );
    assert.equal(list[0].snapshot, undefined);
    await bob.get(history).expect(404);
    await bob.get(history + "/1").expect(404);
    await bob
      .post(history + "/1/restore")
      .set(origin)
      .send({ revision: 3 })
      .expect(404);
    await alice
      .put(url)
      .set(origin)
      .send({ ...n, revision: 1 })
      .expect(409);
    await alice
      .put(url)
      .set(origin)
      .send({ ...n, revision: 3, links: [crypto.randomUUID()] })
      .expect(404);
    const replay = { revision: 3, requestId: crypto.randomUUID() };
    for (let i = 0; i < 2; i++) {
      const restored = (
        await alice
          .post(history + "/1/restore")
          .set(origin)
          .send(replay)
          .expect(200)
      ).body;
      assert.equal(restored.revision, 4);
      assert.deepEqual(restored.links, [first]);
    }
    assert.deepEqual(
      (await alice.get(history + "/2")).body.blocks,
      structured.blocks,
    );
    assert.equal((await alice.get(history + "?before=4")).body.items.length, 3);
    await alice
      .post(history + "/3/restore")
      .set(origin)
      .send({ revision: 3 })
      .expect(409);
    const createPayload = { ...n, requestId: crypto.randomUUID() };
    const once = await alice
      .post(base + "notes")
      .set(origin)
      .send(createPayload)
      .expect(201);
    const twice = await alice
      .post(base + "notes")
      .set(origin)
      .send(createPayload)
      .expect(201);
    assert.equal(once.body.id, twice.body.id);

    await alice
      .post(base + "logout")
      .set(origin)
      .expect(204);
    await alice.get(base + "workspace").expect(401);
    await db.close();
    db = await connect("", path);
    server = app(db);
    const reopened = (await (await login(a)).get(base + "workspace")).body;
    assert.equal(reopened.connections.length, 4);
    const tasks = reopened.tasks;
    assert.equal(tasks.length, 1);
    assert.equal(tasks[0].day, planned.day);
    assert.equal(tasks[0].project, project);
  } finally {
    await db.close();
  }
});
import { task as schema } from "./entities.ts";
test("fecha civil y normalización", () => {
  const t = {
    title: "  Leer  ",
    day: "2028-02-29",
    project: null,
    state: "todo",
  };
  assert.equal(schema.parse(t).title, "Leer");
  assert.equal(schema.safeParse({ ...t, day: "2027-02-29" }).success, false);
  assert.equal(
    schema.safeParse({ ...t, space: crypto.randomUUID() }).success,
    false,
  );
});
