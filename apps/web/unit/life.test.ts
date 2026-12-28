import { test } from "node:test";
import assert from "node:assert/strict";
import { eventsOn, happens, periodOf, weekStart } from "../app/dates.ts";
import { goalProgress, isLate, notices, summary } from "../app/metrics.ts";
import { parseCsv, toCsv } from "../app/csv.ts";
import { guess, readCourses } from "../app/course-rows.ts";
import { calendar } from "../app/ics.ts";
import {
  apply,
  complete,
  headers,
  operation,
  rebuild,
  type Local,
} from "../app/offline/operations.ts";
import type { Block, Data, Goal } from "../app/model.ts";

const space = (part: Partial<Data> = {}): Local => ({
  data: complete({ owner: "u@s", expires: "", ...part } as Data),
  positions: [],
  queue: [],
  confirmed: 0,
});
const event = (e: Partial<Block>): Block => ({
  id: "e",
  title: "Cita",
  project: null,
  day: "2027-01-31",
  starts: "09:00",
  ends: "10:00",
  ...e,
});

test("series respect their rule, start and end", () => {
  const monthly = event({ repeat: "monthly" });
  assert.ok(happens(monthly, "2027-02-28"));
  assert.ok(happens(monthly, "2027-03-31"));
  assert.ok(!happens(monthly, "2027-03-28"));
  assert.ok(!happens(monthly, "2026-12-31"));
  const weekly = event({ repeat: "weekly", until: "2027-02-07" });
  assert.ok(happens(weekly, "2027-02-07"));
  assert.ok(!happens(weekly, "2027-02-14"));
  assert.ok(!happens(event({ repeat: "weekdays" }), "2027-02-06"));
  assert.equal(eventsOn([event({})], "2027-02-01").length, 0);
});
test("periods cover the calendar without gaps", () => {
  assert.equal(weekStart("2027-01-03"), "2026-12-28");
  assert.deepEqual(periodOf("quarter", "2027-12-31"), {
    start: "2027-10-01",
    next: "2028-01-01",
    end: "2027-12-31",
  });
  assert.equal(periodOf("month", "2028-02-10").end, "2028-02-29");
  assert.equal(periodOf("year", "2027-05-05").next, "2028-01-01");
});
test("goal progress is weighted, bounded and supports descending targets", () => {
  const goal = (results: object[]) => ({ results }) as unknown as Goal;
  const r = { title: "", unit: "", weight: 1 };
  assert.equal(goalProgress(goal([])), null);
  assert.equal(
    goalProgress(goal([{ ...r, start: 100, current: 95, target: 80 }])),
    25,
  );
  assert.equal(
    goalProgress(
      goal([
        { ...r, start: 0, current: 50, target: 10, weight: 3 },
        { ...r, start: 0, current: -4, target: 10 },
      ]),
    ),
    75,
  );
});
test("finished courses do not count as evidence", () => {
  const { data } = space({
    courses: [{ id: "c", state: "done" }],
    journal: [
      { day: "2027-01-05", debit: "Banco", credit: "Ingresos", cents: 900 },
      { day: "2027-01-06", debit: "Gastos", credit: "Banco", cents: 400 },
      { day: "2027-01-06", debit: "Caja", credit: "Banco", cents: 100 },
    ],
  } as unknown as Partial<Data>);
  const s = summary(data, "month", "2027-01-20");
  assert.equal(s.evidence, 0);
  assert.equal(s.money, 500);
});
test("notices list late, due and imminent items once", () => {
  const { data } = space({
    events: [event({ day: "2027-01-10", starts: "09:30", repeat: null })],
    tasks: [
      { id: "1", title: "A", state: "todo", day: null, due: "2027-01-09" },
      { id: "2", title: "B", state: "todo", day: null, due: "2027-01-10" },
      { id: "3", title: "C", state: "done", day: null, due: "2027-01-01" },
    ],
  } as unknown as Partial<Data>);
  const list = notices(data, "2027-01-10", new Date(2027, 0, 10, 9, 0));
  assert.deepEqual(
    list.map((n) => n.text),
    ["Empieza en 30 min", "Vencida", "Vence hoy"],
  );
  assert.ok(!isLate({ day: "2027-01-01", due: "2027-02-01" }, "2027-01-10"));
});
test("CSV handles quotes, separators, bad rows and duplicates", () => {
  const rows = parseCsv(
    '\uFEFFCurso;Instructor;Avance\r\n"Java ""básico""; hoy";Ana;40 %\r\nJAVA "BASICO"; ana;0\r\n;Sin título;2\r\nSQL;Luis;140\r\nSQL;Luis;\r\nsql;LUIS;3\r\n',
  );
  assert.equal(rows[1][0], 'Java "básico"; hoy');
  const parsed = readCourses(rows.slice(1), guess(rows[0]), []);
  assert.equal(parsed[0].course?.progress, 40);
  assert.ok(parsed[2].problem);
  assert.match(parsed[3].problem!, /0 y 100/);
  assert.equal(parsed[4].course?.progress, null);
  assert.ok(parsed[5].duplicate);
  const [bad] = readCourses(
    [["x", "javascript:alert(1)"]],
    { title: 0, url: 1 },
    [],
  );
  assert.ok(bad.problem);
  assert.equal(toCsv([["=1+1", 'a"b', -3]]), '\uFEFF\'=1+1,"a""b",-3');
});
test("ICS escapes text, folds long lines and writes rules", () => {
  const text = calendar([
    event({ title: "Uno, dos; " + "ñ".repeat(80), repeat: "monthly" }),
  ]);
  assert.ok(text.includes("SUMMARY:Uno\\, dos\\; "));
  assert.ok(text.includes("BYMONTHDAY=28,29,30,31;BYSETPOS=-1"));
  for (const line of text.split("\r\n"))
    assert.ok(new TextEncoder().encode(line).length <= 75);
});
test("removing offline clears references and replays with its revision", () => {
  const local = space({
    projects: [{ id: "p", name: "Casa", revision: 4 }],
    skills: [{ id: "s", title: "SQL", revision: 1 }],
    evidence: [{ id: "v", skill: "s" }],
    tasks: [{ id: "t", title: "A", state: "todo", project: "p" }],
    connections: [{ source: "p", target: "t", label: "x" }],
  } as unknown as Partial<Data>);
  const c = operation(local.data, "projects/p", "DELETE", {});
  assert.equal(headers("u@s", c)["X-Praxis-Revision"], "4");
  apply(local, c);
  apply(local, operation(local.data, "skills/s", "DELETE", {}));
  assert.equal(local.data.projects.length + local.data.evidence.length, 0);
  assert.equal(local.data.tasks[0].project, null);
  assert.equal(local.data.connections.length, 0);
});
test("habit marks are idempotent and survive an edit", () => {
  const local = space({
    habits: [{ id: "h", title: "Leer", revision: 1, days: [] }],
  } as unknown as Partial<Data>);
  const mark = operation(local.data, "habits/h/days/2027-01-02", "PUT", {});
  assert.equal(mark.expected, undefined);
  local.queue = [
    mark,
    mark,
    operation(local.data, "habits/h", "PUT", { title: "Leer más" }),
  ];
  rebuild(local, local.data);
  assert.deepEqual(local.data.habits[0].days, ["2027-01-02"]);
  assert.equal(local.data.habits[0].title, "Leer más");
});
test("a copy from an earlier version gains the missing modules", () => {
  assert.deepEqual(complete({ notes: [] } as unknown as Data).goals, []);
});
