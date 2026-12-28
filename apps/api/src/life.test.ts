import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { connect } from "./db.ts";
import { app } from "./app.ts";
import { provision } from "./auth.ts";
import { relocate } from "./backup.ts";

const origin = { Origin: "http://localhost:3100" };
const base = "/api/v1/";
type Row = Record<string, any>;
async function setup() {
  // TEST_DATABASE_URL must name a disposable database. The suite creates its own accounts.
  const db = await connect(process.env.TEST_DATABASE_URL || "", "memory://");
  const server = app(db);
  async function client() {
    const user = {
      email: crypto.randomUUID() + "@example.org",
      password: crypto.randomUUID(),
    };
    await provision(db, user);
    const agent = request.agent(server);
    await agent
      .post(base + "login")
      .set(origin)
      .send(user)
      .expect(204);
    const call = (
      method: "post" | "put" | "delete" | "get",
      path: string,
      status: number,
      body?: object,
      headers: Record<string, string> = {},
    ) =>
      agent[method](base + path)
        .set({ ...origin, ...headers })
        .send(body)
        .expect(status)
        .then((r) => r.body as Row);
    return {
      user,
      call,
      make: async (path: string, body: object) =>
        (await call("post", path, 201, body)).id as string,
      space: () => call("get", "workspace", 200),
    };
  }
  return { db, server, client };
}
const goal = {
  title: "Correr 10 km",
  year: 2027,
  results: [{ title: "Distancia", start: 2, current: 4, target: 10 }],
};
const task = { title: "Entrenar", day: null, state: "todo", project: null };

test("tareas completas, recurrencia y aislamiento", async () => {
  const { db, client } = await setup();
  try {
    const a = await client(),
      b = await client();
    const g = await a.make("goals", goal);
    await b.call("post", "tasks", 404, { ...task, goal: g });
    await a.call("post", "goals", 400, {
      ...goal,
      results: [{ title: "x", start: 1, current: 1, target: 1 }],
    });
    const body = {
      ...task,
      goal: g,
      day: "2020-01-31",
      due: "2020-02-02",
      repeat: "monthly",
      detail: "Zona 2",
      checks: [{ text: "Calentar", done: true }],
    };
    const id = await a.make("tasks", body);
    const done = { ...body, state: "done" };
    const op = { "X-Praxis-Op": crypto.randomUUID() };
    for (let i = 0; i < 2; i++)
      await a.call("put", "tasks/" + id, 200, done, op);
    let tasks: Row[] = (await a.space()).tasks;
    assert.equal(tasks.length, 2);
    const closed = tasks.find((t) => t.id === id)!;
    const next = tasks.find((t) => t.id !== id)!;
    assert.ok(closed.completed);
    assert.equal(closed.repeat, null);
    assert.equal(next.state, "todo");
    assert.equal(next.completed, null);
    assert.ok(
      next.day >= new Date(Date.now() - 864e5).toISOString().slice(0, 10),
    );
    assert.equal(+new Date(next.due) - +new Date(next.day), 2 * 864e5);
    assert.deepEqual(next.checks, [{ text: "Calentar", done: false }]);
    // Reopening and closing the finished occurrence must not create another one.
    await a.call("put", "tasks/" + id, 200, {
      ...done,
      repeat: null,
      state: "todo",
    });
    await a.call("put", "tasks/" + id, 200, { ...done, repeat: null });
    tasks = (await a.space()).tasks;
    assert.equal(tasks.length, 2);
    const [row] = await db.query<{ d: string; m: string }>(
      "select next_day('2027-01-08','weekdays','2027-01-08')::text d,next_day('2027-01-31','monthly','2027-01-31')::text m",
    );
    assert.deepEqual(row, { d: "2027-01-11", m: "2027-02-28" });
    const found = await a.call("get", "search?q=calentar&kind=tasks", 200);
    assert.equal(found.items.length, 2);
    assert.equal(
      (await a.call("get", "search?q=distancia", 200)).items[0].id,
      g,
    );
    assert.equal((await b.space()).goals.length, 0);
  } finally {
    await db.close();
  }
});

test("el curso no acredita dominio, el tiempo no se solapa y los hábitos son idempotentes", async () => {
  const { db, client } = await setup();
  try {
    const a = await client(),
      b = await client();
    const c = await a.make("courses", { title: "Java", state: "done" });
    await a.call("post", "courses", 400, {
      title: "x",
      url: "javascript:alert(1)",
    });
    const s = await a.make("skills", { title: "POO" });
    assert.equal((await a.space()).evidence.length, 0);
    const proof = {
      title: "API propia",
      skill: s,
      course: c,
      day: "2027-01-02",
      level: 3,
      autonomy: "alone",
    };
    await b.call("post", "evidence", 404, { ...proof, course: null });
    await a.make("evidence", proof);
    const at = (h: string) => "2027-01-02T" + h + ":00-05:00";
    const block = { title: "Práctica", starts: at("08:00"), ends: at("09:00") };
    const t = await a.make("time_entries", { ...block, skill: s });
    await a.call("post", "time_entries", 409, {
      ...block,
      starts: at("08:30"),
      ends: at("09:30"),
    });
    await a.call("post", "time_entries", 400, { ...block, ends: at("07:00") });
    await a.make("time_entries", { title: "Sigue", starts: at("09:00") });
    await a.call("post", "time_entries", 409, {
      title: "Otro",
      starts: at("11:00"),
    });
    await a.call("put", "time_entries/" + t, 409, {
      ...block,
      ends: at("09:10"),
    });
    await b.make("time_entries", block);
    const h = await a.make("habits", { title: "Leer", per_week: 3 });
    for (let i = 0; i < 2; i++)
      await a.call("put", `habits/${h}/days/2027-01-02`, 204);
    await b.call("put", `habits/${h}/days/2027-01-02`, 404);
    await b.call("delete", `habits/${h}/days/2027-01-02`, 204);
    assert.deepEqual((await a.space()).habits[0].days, ["2027-01-02"]);
    const review = { kind: "week", day: "2026-12-28", wins: "Una" };
    await a.make("reviews", review);
    await a.call("post", "reviews", 409, review);
  } finally {
    await db.close();
  }
});

test("papelera conserva relaciones, versiones y respeta revisiones", async () => {
  const { db, client } = await setup();
  try {
    const a = await client(),
      b = await client();
    const p = await a.make("projects", { name: "Casa" });
    const n = await a.make("notes", {
      title: "Plano",
      body: "v1",
      notebook: "Ideas",
      pinned: false,
      links: [],
      project: p,
    });
    const t = await a.make("tasks", { ...task, project: p, note: n });
    await a.call("put", "connections", 204, {
      source: p,
      target: n,
      label: "Base",
    });
    await b.call("delete", "projects/" + p, 404);
    await a.call("delete", "projects/" + p, 409, undefined, {
      "X-Praxis-Revision": "7",
    });
    await a.call("delete", "journal/" + p, 404);
    const rev = { "X-Praxis-Revision": "1" };
    for (let i = 0; i < 2; i++)
      await a.call("delete", "projects/" + p, 204, undefined, rev);
    await a.call("delete", "notes/" + n, 204, undefined, rev);
    let s = await a.space();
    assert.equal(s.projects.length + s.notes.length + s.connections.length, 0);
    assert.equal(s.tasks[0].project, null);
    assert.equal(s.tasks[0].note, null);
    assert.equal((await a.call("get", "trash", 200)).length, 2);
    assert.equal((await b.call("get", "trash", 200)).length, 0);
    await b.call("post", `trash/${n}/restore`, 404);
    // The note returns first, while its project is still in the trash.
    await a.call("post", `trash/${n}/restore`, 200);
    await a.call("post", `trash/${p}/restore`, 200);
    s = await a.space();
    assert.equal(s.tasks[0].project, p);
    assert.equal(s.tasks[0].note, n);
    assert.equal(s.connections.length, 1);
    assert.equal(s.notes[0].project, p);
    assert.equal(
      (await a.call("get", `notes/${n}/versions`, 200)).items.length,
      1,
    );
    await a.call("delete", "tasks/" + t, 204);
    await a.call("delete", "trash/" + t, 204);
    await a.call("post", `trash/${t}/restore`, 404);
  } finally {
    await db.close();
  }
});

test("exportar y recuperar todo el espacio", async () => {
  const { db, server, client } = await setup();
  try {
    const a = await client(),
      b = await client();
    const g = await a.make("goals", goal);
    const p = await a.make("projects", { name: "Obra", goal: g });
    const n = await a.make("notes", {
      title: "Uno",
      body: "Hola",
      notebook: "Ideas",
      pinned: true,
      links: [],
      project: p,
    });
    await a.make("notes", {
      title: "Dos",
      body: "",
      notebook: "Ideas",
      pinned: false,
      links: [n],
      project: null,
    });
    await a.make("tasks", { ...task, project: p, note: n, state: "done" });
    const c = await a.make("courses", {
      title: "Libro",
      kind: "book",
      goal: g,
    });
    const k = await a.make("skills", { title: "SQL" });
    await a.make("evidence", {
      title: "Consulta",
      skill: k,
      course: c,
      day: "2027-01-02",
      level: 2,
      autonomy: "docs",
    });
    await a.make("time_entries", {
      title: "Leer",
      starts: "2027-01-01T10:00:00Z",
      ends: "2027-01-01T11:00:00Z",
      course: c,
    });
    await a.make("events", {
      title: "Cita",
      project: p,
      day: "2027-01-01",
      starts: "10:00",
      ends: "11:00",
      repeat: "weekly",
    });
    await a.make("journal", {
      title: "Pago",
      project: p,
      day: "2027-01-01",
      debit: "Gastos",
      credit: "Caja",
      cents: 100,
    });
    const h = await a.make("habits", { title: "Leer" });
    await a.call("put", `habits/${h}/days/2027-01-02`, 204);
    await a.call("put", "connections", 204, {
      source: g,
      target: k,
      label: "Usa",
    });
    await a.call("put", "graph/positions", 204, [
      { id: g, x: 1, y: 2 },
    ] as object);
    const file = await a.call("get", "export", 200);
    assert.equal((await a.call("post", "import", 200, file)).added, 0);
    const added = (await b.call("post", "import", 200, file)).added;
    assert.equal((await b.call("post", "import", 200, file)).added, 0);
    const copy = await b.call("get", "export", 200);
    const shape = (o: Row) =>
      Object.fromEntries(
        Object.entries(o)
          .filter(([, v]) => Array.isArray(v))
          .map(([key, v]) => [key, v.length]),
      );
    assert.deepEqual(shape(copy), shape(file));
    assert.equal(added, 12);
    const normal = (o: Row) => {
      const { exported: _, ...rest } = o;
      return rest;
    };
    const space = (await b.space()).owner.split("@")[1];
    const sort = (o: Row): unknown =>
      JSON.stringify(o, (_, v) =>
        Array.isArray(v)
          ? v.map((x) => JSON.stringify(x)).sort()
          : v && typeof v === "object"
            ? Object.fromEntries(Object.entries(v).sort())
            : v,
      );
    // Relations keep pointing to the same records under their new identities.
    const moved = JSON.parse(relocate(JSON.stringify(normal(file)), space));
    moved.connections = moved.connections.map((e: Row) => {
      const [source, target] = [e.source, e.target].sort();
      return { source, target, label: e.label };
    });
    assert.equal(sort(normal(copy)), sort(moved));
    await b.call("post", "import", 400, {
      courses: [{ id: c, title: "x", url: "javascript:1" }],
    });
    await b.call("post", "import", 404, {
      tasks: [{ ...task, id: crypto.randomUUID(), goal: crypto.randomUUID() }],
    });
    await request(server)
      .post(base + "import")
      .set(origin)
      .send(file)
      .expect(401);
  } finally {
    await db.close();
  }
});

test("cambiar la contraseña cierra las demás sesiones", async () => {
  const { db, server, client } = await setup();
  try {
    const a = await client();
    const other = request.agent(server);
    await other
      .post(base + "login")
      .set(origin)
      .send(a.user)
      .expect(204);
    const password = crypto.randomUUID();
    await a.call("post", "password", 403, { current: "incorrecta", password });
    await a.call("post", "password", 204, {
      current: a.user.password,
      password,
    });
    await other.get(base + "workspace").expect(401);
    await a.space();
    await request(server)
      .post(base + "login")
      .set(origin)
      .send(a.user)
      .expect(401);
  } finally {
    await db.close();
  }
});
