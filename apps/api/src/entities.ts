import { z } from "zod";
const id = z.uuid().nullable().default(null);
const day = z.iso.date();
const date = day.nullable().default(null);
const title = z.string().trim().min(1).max(240);
const area = z.string().trim().max(60).default("");
const detail = z.string().max(10000).default("");
const priority = z.int().min(0).max(2).default(0);
const time = z.iso.time({ precision: -1 });
const repeat = z
  .enum(["daily", "weekdays", "weekly", "monthly"])
  .nullable()
  .default(null);
// Only web links. A stored javascript: URL would run when opened.
const url = z
  .union([z.literal(""), z.url({ protocol: /^https?$/ }).max(2000)])
  .default("");
export const autonomies = [
  "alone",
  "docs",
  "tutor",
  "assisted",
  "generated",
] as const;
const account = z.enum([
  "Caja",
  "Banco",
  "Ingresos",
  "Gastos",
  "Pasivos",
  "Patrimonio",
]);
const amount = z.number().min(-1e12).max(1e12);

export const task = z.strictObject({
  title,
  detail,
  priority,
  repeat,
  project: z.uuid().nullable(),
  note: id,
  goal: id,
  day: day.nullable(),
  due: date,
  state: z.enum(["inbox", "todo", "doing", "done"]),
  checks: z
    .array(
      z.strictObject({
        text: z.string().trim().min(1).max(240),
        done: z.boolean(),
      }),
    )
    .max(100)
    .default([]),
});
const project = z.strictObject({
  name: z.string().trim().min(1).max(80),
  detail,
  goal: id,
  due: date,
  state: z.enum(["active", "paused", "done"]).default("active"),
});
const event = z
  .strictObject({
    title,
    detail,
    project: z.uuid().nullable(),
    day,
    starts: time,
    ends: time,
    repeat,
    until: date,
  })
  .refine((e) => e.starts < e.ends && (!e.until || e.until >= e.day));
const journal = z
  .strictObject({
    title,
    project: z.uuid().nullable(),
    day,
    debit: account,
    credit: account,
    cents: z.int().positive().max(2147483647),
  })
  .refine((e) => e.debit !== e.credit);
const goal = z
  .strictObject({
    title,
    why: detail,
    area,
    year: z.int().min(2000).max(2200),
    starts: date,
    due: date,
    state: z.enum(["active", "paused", "done", "dropped"]).default("active"),
    priority,
    results: z
      .array(
        z
          .strictObject({
            title,
            unit: z.string().trim().max(20).default(""),
            start: amount.default(0),
            current: amount,
            target: amount,
            weight: z.int().min(1).max(10).default(1),
          })
          .refine((r) => r.start !== r.target),
      )
      .max(20)
      .default([]),
  })
  .refine((g) => !g.starts || !g.due || g.starts <= g.due);
const course = z.strictObject({
  title,
  detail,
  priority,
  url,
  goal: id,
  author: z.string().trim().max(160).default(""),
  platform: z.string().trim().max(80).default(""),
  kind: z
    .enum([
      "course",
      "book",
      "video",
      "docs",
      "article",
      "lab",
      "certification",
    ])
    .default("course"),
  ownership: z.enum(["wishlist", "owned"]).default("owned"),
  state: z
    .enum(["pending", "planned", "doing", "paused", "done", "dropped"])
    .default("pending"),
  progress: z.int().min(0).max(100).nullable().default(null),
});
const instant = z.iso.datetime({ offset: true });
const entry = z
  .strictObject({
    title,
    detail,
    starts: instant,
    ends: instant.nullable().default(null),
    kind: z
      .enum([
        "work",
        "theory",
        "guided",
        "practice",
        "reading",
        "review",
        "project",
      ])
      .default("work"),
    autonomy: z.enum(autonomies).nullable().default(null),
    project: id,
    task: id,
    goal: id,
    course: id,
    skill: id,
  })
  .refine((e) => !e.ends || Date.parse(e.ends) > Date.parse(e.starts));

const cents = z.int().positive().max(2147483647);
const amountCents = z.int().positive().max(1e14).nullable().default(null);
const flow = z.enum(["expense", "income", "transfer"]);
const target = id;
// A transfer moves money between two own accounts, so it has no category.
const balanced = (m: {
  kind: string;
  account: string;
  target: string | null;
  category: string | null;
}) =>
  m.kind === "transfer"
    ? !!m.target && m.target !== m.account && !m.category
    : !m.target;
const movement = z
  .strictObject({
    title,
    kind: flow,
    day,
    cents,
    account: z.uuid(),
    target,
    category: id,
    project: id,
    detail,
    debt: id,
    installment: z.int().min(1).max(600).nullable().default(null),
  })
  .refine(balanced)
  .refine(
    (m) =>
      !m.debt === !m.installment &&
      (!m.debt ||
        (m.kind === "transfer" && [m.account, m.target].includes(m.debt))),
  );
const rhythm = z.enum([
  "weekly",
  "biweekly",
  "semimonthly",
  "monthly",
  "quarterly",
  "yearly",
]);
const plan = z
  .strictObject({
    title,
    kind: flow,
    cents,
    account: z.uuid(),
    target,
    category: id,
    project: id,
    day,
    repeat: rhythm,
    until: date,
    auto: z.boolean().default(false),
    state: z.enum(["active", "paused"]).default("active"),
    detail,
  })
  .refine((p) => balanced(p) && (!p.until || p.until >= p.day));

export const schemas = {
  goals: goal,
  projects: project,
  tasks: task,
  events: event,
  journal,
  courses: course,
  skills: z.strictObject({ title, area, detail }),
  evidence: z.strictObject({
    title,
    detail,
    url,
    day,
    skill: z.uuid(),
    course: id,
    level: z.int().min(0).max(5),
    autonomy: z.enum(autonomies),
  }),
  time_entries: entry,
  habits: z.strictObject({
    title,
    area,
    detail,
    per_week: z.int().min(1).max(7).default(7),
    state: z.enum(["active", "paused"]).default("active"),
  }),
  accounts: z
    .strictObject({
      title,
      kind: z.enum([
        "cash",
        "bank",
        "savings",
        "investment",
        "receivable",
        "card",
        "loan",
      ]),
      opening: z.int().min(-1e14).max(1e14).default(0),
      target_cents: amountCents,
      due: date,
      state: z.enum(["active", "archived"]).default("active"),
      detail,
      party: z.string().trim().max(160).default(""),
      installments: z.int().min(1).max(600).nullable().default(null),
      repeat: rhythm.nullable().default(null),
    })
    .refine((a) =>
      a.installments === null
        ? a.repeat === null
        : a.repeat !== null &&
          !!a.due &&
          a.opening > 0 &&
          ["loan", "receivable"].includes(a.kind),
    ),
  categories: z.strictObject({
    title,
    kind: z.enum(["expense", "income"]),
    budget_cents: amountCents,
  }),
  plans: plan,
  movements: movement,
  reviews: z.strictObject({
    kind: z.enum(["day", "week", "month", "quarter", "year"]),
    day,
    wins: detail,
    lessons: detail,
    obstacles: detail,
    changes: detail,
    next: detail,
  }),
};
export type Entity = keyof typeof schemas;
export const entities = Object.keys(schemas) as Entity[];
export const columnsOf = (e: Entity) => Object.keys(schemas[e].shape);
// PostgreSQL reads a JavaScript array as text[]. JSONB columns need their serialized form.
export const encode = (v: unknown) =>
  v !== null && typeof v === "object" ? JSON.stringify(v) : v;
