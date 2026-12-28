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
    await alice
      .post(base + "logout")
      .set(origin)
      .expect(204);
    await alice.get(base + "workspace").expect(401);
    await db.close();
    db = await connect("", path);
    server = app(db);
    const tasks = (await (await login(a)).get(base + "workspace")).body.tasks;
    assert.equal(tasks.length, 1);
    assert.equal(tasks[0].day, planned.day);
    assert.equal(tasks[0].project, project);
  } finally {
    await db.close();
  }
});
import { task as schema } from "./task.ts";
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
