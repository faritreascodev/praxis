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

test("cuentas, movimientos, recurrentes y conservación del historial", async () => {
  const { db, client } = await setup();
  try {
    const a = await client(),
      b = await client();
    const [{ now }] = await db.query<{ now: string }>(
      "select (now() at time zone 'America/Guayaquil')::date::text as now",
    );
    const bank = await a.make("accounts", {
      title: "Banco",
      kind: "bank",
      opening: 10000,
    });
    const goal = await a.make("accounts", {
      title: "Viaje",
      kind: "savings",
      target_cents: 50000,
    });
    const pay = await a.make("categories", { title: "Sueldo", kind: "income" });
    const food = await a.make("categories", {
      title: "Comida",
      kind: "expense",
      budget_cents: 20000,
    });
    await a.call("post", "categories", 409, {
      title: "Comida",
      kind: "expense",
    });
    const spend = {
      title: "Almuerzo",
      kind: "expense",
      day: now,
      cents: 350,
      account: bank,
      category: food,
    };
    const m = await a.make("movements", spend);
    await a.call("post", "movements", 400, { ...spend, cents: 0 });
    await a.call("post", "movements", 400, { ...spend, target: goal });
    await a.call("post", "movements", 400, { ...spend, kind: "transfer" });
    await a.call("post", "movements", 404, { ...spend, category: pay });
    await b.call("post", "movements", 404, { ...spend, category: null });
    await a.make("movements", {
      ...spend,
      kind: "transfer",
      target: goal,
      category: null,
    });

    // Three automatic paydays are due. Opening the space from two tabs records each one once.
    const [{ first }] = await db.query<{ first: string }>(
      "select ($1::date-28)::text as first",
      [now],
    );
    const salary = {
      title: "Sueldo",
      kind: "income",
      cents: 60000,
      account: bank,
      category: pay,
      day: first,
      repeat: "biweekly",
      auto: true,
    };
    const s = await a.make("plans", salary);
    await Promise.all([a.space(), a.space()]);
    const paid = (x: Row) => x.movements.filter((r: Row) => r.plan === s);
    let space = await a.space();
    assert.equal(paid(space).length, 3);
    assert.equal(space.plans[0].settled, now);
    // Editing one payment keeps its origin. Removing it does not bring it back.
    const { id, revision } = paid(space)[0];
    await a.call(
      "put",
      "movements/" + id,
      200,
      { ...spend, kind: "income", category: pay, cents: 61000 },
      { "X-Praxis-Revision": String(revision) },
    );
    space = await a.space();
    assert.equal(paid(space).length, 3);
    await a.call("delete", "movements/" + id, 204);
    assert.equal(paid(await a.space()).length, 2);
    await a.call("post", `trash/${id}/restore`, 200);
    assert.equal(paid(await a.space()).length, 3);

    // A series awaiting confirmation takes the real amount and can be skipped.
    const rent = await a.make("plans", {
      ...salary,
      title: "Luz",
      kind: "expense",
      category: food,
      auto: false,
    });
    const at = (d: string) => `plans/${rent}/occurrences/${d}`;
    const [{ second }] = await db.query<{ second: string }>(
      "select ($1::date-14)::text as second",
      [now],
    );
    await a.call("put", at(second), 409, { cents: 2150 });
    await b.call("put", at(first), 404, { cents: 2150 });
    const op = { "X-Praxis-Op": crypto.randomUUID() };
    for (let i = 0; i < 2; i++)
      await a.call("put", at(first), 204, { cents: 2150 }, op);
    await a.call("put", at(second), 204, { cents: 1, skip: true });
    space = await a.space();
    const lights = space.movements.filter((r: Row) => r.plan === rent);
    assert.deepEqual(
      lights.map((r: Row) => [r.cents, r.occurrence]),
      [[2150, first]],
    );

    // A payment imported from the bank settles its date and is not recorded again.
    const gym = await a.make("plans", {
      ...salary,
      title: "Gimnasio",
      kind: "expense",
      category: null,
      auto: true,
      day: now,
      state: "paused",
    });
    const imported = {
      movements: [
        {
          ...spend,
          id: "0f5b2c1e-1111-8abc-8def-0123456789ab",
          title: "DEB GIMNASIO",
          plan: gym,
          occurrence: now,
        },
      ],
    };
    assert.equal((await a.call("post", "import", 200, imported)).added, 1);
    assert.equal((await a.call("post", "import", 200, imported)).added, 0);
    space = await a.space();
    assert.equal(space.plans.find((p: Row) => p.id === gym).settled, now);
    assert.equal(space.movements.filter((r: Row) => r.plan === gym).length, 1);

    // Accounts with history are archived, not removed.
    await a.call("delete", "accounts/" + bank, 409);
    await a.call("delete", "categories/" + food, 204);
    assert.equal(
      (await a.space()).movements.find((r: Row) => r.id === m).category,
      null,
    );
    await a.call("post", `trash/${food}/restore`, 200);
    const file = await a.call("get", "export", 200);
    await b.make("categories", { title: "Comida", kind: "expense" });
    await b.call("post", "import", 200, file);
    assert.equal((await b.call("post", "import", 200, file)).added, 0);
    const copy = await b.space();
    assert.equal(copy.movements.length, file.movements.length);
    assert.equal(copy.categories.length, 2);
    assert.equal(
      copy.movements.filter((r: Row) => r.plan).length,
      file.movements.filter((r: Row) => r.plan).length,
    );

    const rows = await db.query<{ d: string }>(
      `select occurrence_after(o::date,r,a::date)::text d from (values
('2027-01-31','monthly',null),('2027-01-31','monthly','2027-01-31'),('2027-01-31','monthly','2027-02-28'),
('2027-01-10','semimonthly',null),('2027-01-10','semimonthly','2027-01-15'),
('2028-02-29','yearly','2028-02-29'),('2027-01-01','weekly','2027-01-08')) v(o,r,a)`,
    );
    assert.deepEqual(
      rows.map((r) => r.d),
      [
        "2027-01-31",
        "2027-02-28",
        "2027-03-31",
        "2027-01-15",
        "2027-01-31",
        "2029-02-28",
        "2027-01-15",
      ],
    );
    // Resuming a paused series does not record the time it was paused.
    const old = { ...salary, title: "Club", state: "paused" };
    const club = await a.make("plans", old);
    await a.call("put", "plans/" + club, 200, { ...old, state: "active" });
    const after = (await a.space()).movements.filter(
      (r: Row) => r.plan === club,
    );
    assert.deepEqual(
      after.map((r: Row) => r.occurrence),
      [now],
    );
  } finally {
    await db.close();
  }
});

test("deudas por cuotas, sin pagos repetidos y con deshacer", async () => {
  const { db, client } = await setup();
  try {
    const a = await client(),
      b = await client();
    const bank = await a.make("accounts", { title: "Banco", kind: "bank" });
    const owed = {
      title: "Laptop",
      kind: "loan",
      opening: 100000,
      party: "Almacén",
      installments: 3,
      repeat: "monthly",
      due: "2027-01-31",
    };
    const debt = await a.make("accounts", owed);
    await a.call("post", "accounts", 400, { ...owed, due: null });
    await a.call("post", "accounts", 400, { ...owed, repeat: null });
    await a.call("post", "accounts", 400, { ...owed, kind: "bank" });
    const pay = {
      title: "Cuota 1",
      kind: "transfer",
      day: "2027-01-31",
      cents: 33334,
      account: bank,
      target: debt,
      debt,
      installment: 1,
    };
    await a.call("post", "movements", 400, { ...pay, installment: null });
    await a.call("post", "movements", 400, { ...pay, target: null });
    await a.call("post", "movements", 400, {
      ...pay,
      debt: crypto.randomUUID(),
    });
    await b.call("post", "movements", 404, pay);
    // Two devices mark the same installment at the same time. Only one payment stays.
    const sent = await Promise.allSettled(
      [1, 2].map(() => a.call("post", "movements", 201, pay)),
    );
    assert.equal(sent.filter((r) => r.status === "fulfilled").length, 1);
    const [first] = (await a.space()).movements;
    await a.call("delete", "movements/" + first.id, 204);
    const again = await a.make("movements", pay);
    // The undone payment cannot come back while another one covers its place.
    await a.call("post", `trash/${first.id}/restore`, 409);
    await a.call("delete", "movements/" + again, 204);
    await a.call("post", `trash/${first.id}/restore`, 200);
    await a.call("delete", "accounts/" + debt, 409);
    const file = await a.call("get", "export", 200);
    await b.call("post", "import", 200, file);
    const copy = await b.space();
    assert.equal(copy.movements[0].installment, 1);
    assert.equal(
      copy.accounts.find((x: Row) => x.kind === "loan").installments,
      3,
    );
  } finally {
    await db.close();
  }
});
test("versión del espacio, avisos en vivo y dispositivos", async () => {
  const { db, server, client } = await setup();
  const http = server.listen(0, "127.0.0.1");
  try {
    const a = await client(),
      b = await client();
    const v = async () => (await a.space()).version as number;
    const start = await v();
    assert.equal(await v(), start);
    const t = await a.make("tasks", task);
    assert.ok((await v()) > start);
    const same = await v();
    await a.call("get", "workspace", 304, undefined, {
      "If-None-Match": `"${same}"`,
    });
    await b.make("tasks", task);
    assert.equal(await v(), same);

    // Another device of the same account hears the change, and nobody else does.
    const { port } = http.address() as { port: number };
    const url = `http://127.0.0.1:${port}${base}`;
    const enter = async (user: object, agent: string) => {
      const r = await fetch(url + "login", {
        method: "POST",
        headers: {
          ...origin,
          "Content-Type": "application/json",
          "User-Agent": agent,
        },
        body: JSON.stringify({ ...user, remember: "on" }),
      });
      assert.equal(r.status, 204);
      return r.headers.get("set-cookie")!;
    };
    const cookie = await enter(
      a.user,
      "Mozilla/5.0 (Linux; Android 16) Chrome/140",
    );
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Strict/);
    const stream = await fetch(url + "changes", {
      headers: { Cookie: cookie.split(";")[0] },
    });
    assert.match(stream.headers.get("content-type")!, /event-stream/);
    const reader = stream.body!.getReader();
    const next = async () => {
      const { value, done } = await reader.read();
      return done ? null : JSON.parse(new TextDecoder().decode(value).slice(6));
    };
    assert.deepEqual(await next(), { version: same });
    await b.call("delete", "tasks/" + (await b.space()).tasks[0].id, 204);
    await a.call("delete", "tasks/" + t, 204, undefined, {
      "X-Praxis-Client": "pc",
    });
    const heard = await next();
    assert.equal(heard.by, "pc");
    assert.ok(heard.version > same);

    const devices = (await a.call("get", "sessions", 200)) as unknown as Row[];
    assert.equal(devices.length, 2);
    const phone = devices.find((d) => !d.current)!;
    assert.equal(phone.label, "Chrome en Android");
    assert.ok(phone.lasting);
    assert.ok(!("token" in phone));
    await b.call("delete", "sessions/" + phone.id, 404);
    await a.call("delete", "sessions/" + phone.id, 204);
    assert.equal(await next(), null);
    assert.equal(
      (
        await fetch(url + "workspace", {
          headers: { Cookie: cookie.split(";")[0] },
        })
      ).status,
      401,
    );
    // Many changes at once keep every record and end in one picture.
    await Promise.all(
      Array.from({ length: 12 }, (_, i) =>
        i % 2
          ? a.make("tasks", { ...task, title: "T" + i })
          : a.make("goals", { ...goal, title: "G" + i }),
      ),
    );
    const end = await a.space();
    assert.equal(end.tasks.length + end.goals.length, 12);
  } finally {
    http.closeAllConnections();
    http.close();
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
