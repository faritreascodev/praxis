import { test } from "node:test";
import assert from "node:assert/strict";
import {
  balances,
  budgets,
  byCategory,
  debtOf,
  dueInstallments,
  flowOf,
  forecast,
  inMonth,
  occurrenceAfter,
  pendingDates,
  schedule,
  shiftMonth,
} from "../app/finance.ts";
import { notices, summary } from "../app/metrics.ts";
import {
  apply,
  complete,
  operation,
  paid,
  refused,
  type Local,
} from "../app/offline/operations.ts";
import type { Account, Data, Movement, Plan } from "../app/model.ts";

const move = (m: object) =>
  ({
    title: "x",
    kind: "expense",
    day: "2027-01-10",
    cents: 100,
    account: "bank",
    target: null,
    category: null,
    project: null,
    detail: "",
    ...m,
  }) as Movement;
const plan = (p: object) =>
  ({
    ...move({}),
    id: "p",
    day: "2027-01-31",
    repeat: "monthly",
    until: null,
    auto: false,
    state: "active",
    settled: null,
    ...p,
  }) as Plan;
const space = (part: object): Local => ({
  data: complete({
    owner: "u@s",
    expires: "",
    accounts: [
      { id: "bank", kind: "bank", opening: 10000, title: "Banco" },
      { id: "card", kind: "card", opening: 2000, title: "Visa" },
      { id: "trip", kind: "savings", opening: 0, title: "Viaje" },
    ],
    categories: [
      { id: "food", kind: "expense", title: "Comida", budget_cents: 500 },
      { id: "fun", kind: "expense", title: "Ocio", budget_cents: null },
    ],
    ...part,
  } as unknown as Data),
  positions: [],
  queue: [],
  confirmed: 0,
});

test("balances follow income, card spending, payments and savings", () => {
  const { data } = space({
    movements: [
      move({ kind: "income", cents: 5000 }),
      move({ account: "card", cents: 300 }),
      move({ kind: "transfer", target: "card", cents: 1000 }),
      move({ kind: "transfer", target: "trip", cents: 700 }),
      move({ day: "2027-01-11", cents: 9999 }),
    ],
  });
  const total = balances(data, "2027-01-10");
  assert.equal(total.get("bank"), 10000 + 5000 - 1000 - 700);
  assert.equal(total.get("card"), -2000 - 300 + 1000);
  assert.equal(total.get("trip"), 700);
  // A transfer is neither income nor expense.
  assert.deepEqual(flowOf(data.movements), {
    income: 5000,
    expense: 10299,
    net: -5299,
  });
});
test("series agree with the database at month ends", () => {
  const cases: [string, Plan["repeat"], string | null, string][] = [
    ["2027-01-31", "monthly", null, "2027-01-31"],
    ["2027-01-31", "monthly", "2027-01-31", "2027-02-28"],
    ["2027-01-31", "monthly", "2027-02-28", "2027-03-31"],
    ["2027-01-10", "semimonthly", null, "2027-01-15"],
    ["2027-01-10", "semimonthly", "2027-01-15", "2027-01-31"],
    ["2028-02-29", "yearly", "2028-02-29", "2029-02-28"],
    ["2027-01-01", "weekly", "2027-01-08", "2027-01-15"],
  ];
  for (const [origin, rule, after, expected] of cases)
    assert.equal(occurrenceAfter(origin, rule, after), expected);
  assert.deepEqual(pendingDates(plan({ until: "2027-03-01" }), "2027-12-31"), [
    "2027-01-31",
    "2027-02-28",
  ]);
  assert.deepEqual(pendingDates(plan({ state: "paused" }), "2027-12-31"), []);
  assert.equal(shiftMonth("2027-01", -1), "2026-12");
});
test("the forecast counts what is still to come this month", () => {
  const { data } = space({
    plans: [
      plan({ kind: "income", cents: 6000 }),
      plan({ id: "q", day: "2027-01-05", cents: 400 }),
      plan({ id: "r", day: "2027-02-01", cents: 1 }),
      plan({ id: "s", kind: "transfer", target: "trip", cents: 50 }),
      plan({ id: "t", account: "card", cents: 77 }),
    ],
  });
  assert.deepEqual(forecast(data, "2027-01-10"), {
    available: 10000,
    income: 6000,
    expense: 450,
    end: 15550,
  });
});
test("budgets, categories and notices use the current month", () => {
  const { data } = space({
    plans: [plan({ day: "2027-01-05" })],
    movements: [
      move({ category: "food", cents: 600 }),
      move({ category: "food", cents: 900, day: "2026-12-31" }),
      move({ category: "fun", cents: 700 }),
      move({}),
    ],
  });
  assert.equal(budgets(data, "2027-01")[0].spent, 600);
  assert.deepEqual(
    byCategory(data, inMonth(data.movements, "2027-01")).map((c) => c.title),
    ["Ocio", "Comida", "Sin categoría"],
  );
  assert.deepEqual(
    notices(data, "2027-01-10", new Date("2027-01-10T08:00:00")).map(
      (n) => n.kind,
    ),
    ["money", "money"],
  );
  assert.equal(summary(data, "month", "2027-01-10").money, -1400);
});
test("installments share what is left and extra payments shorten the end", () => {
  const loan = {
    id: "loan",
    kind: "loan",
    title: "Laptop",
    opening: 10000,
    installments: 3,
    repeat: "monthly",
    due: "2027-01-31",
    state: "active",
  };
  const pay = (cents: number, installment: number | null = null) => ({
    id: crypto.randomUUID(),
    kind: "transfer",
    account: "bank",
    target: "loan",
    day: "2027-01-05",
    cents,
    debt: installment ? "loan" : null,
    installment,
  });
  const with_ = (...movements: object[]) =>
    ({
      accounts: [{ id: "bank", kind: "bank", opening: 20000 }, loan],
      plans: [],
      movements,
    }) as unknown as Data;
  const view = (d: Data) =>
    schedule(d, d.accounts[1]).map((x) => [x.day, x.cents, !!x.payment]);
  assert.deepEqual(view(with_()), [
    ["2027-01-31", 3334, false],
    ["2027-02-28", 3334, false],
    ["2027-03-31", 3332, false],
  ]);
  assert.deepEqual(view(with_(pay(3334, 1), pay(5000))), [
    ["2027-01-31", 3334, true],
    ["2027-02-28", 1666, false],
    ["2027-03-31", 0, false],
  ]);
  assert.equal(debtOf(with_(pay(10000)), loan as Account).left, 0);
  // The month ends with one installment less, and a paid one is not announced again.
  assert.equal(forecast(with_(), "2027-01-10").end, 20000 - 3334);
  assert.equal(forecast(with_(pay(3334, 1)), "2027-01-10").end, 20000 - 3334);
  assert.deepEqual(
    dueInstallments(with_(pay(3334, 1)), "2027-02-28").map((x) => x.n),
    [2],
  );
  // Money lent works the other way round.
  const lent = {
    accounts: [
      { ...loan, kind: "receivable", installments: null, repeat: null },
    ],
    plans: [],
    movements: [{ ...pay(4000), account: "loan", target: "bank" }],
  } as unknown as Data;
  assert.equal(schedule(lent, lent.accounts[0])[0].cents, 6000);
  // Another device already paid it.
  const change = operation(with_(), "movements", "POST", pay(3334, 1));
  assert.ok(paid(with_(pay(3334, 1)), change));
  assert.ok(!paid(with_(pay(3334, 2)), change));
});
test("offline confirmation records once and protects used accounts", () => {
  const local = space({ plans: [plan({ day: "2027-01-05", cents: 900 })] });
  const c = operation(local.data, "plans/p/occurrences/2027-01-05", "PUT", {
    cents: 850,
    skip: false,
  });
  apply(local, c);
  apply(local, c);
  assert.equal(local.data.movements.length, 1);
  assert.equal(local.data.movements[0].cents, 850);
  assert.equal(local.data.plans[0].settled, "2027-01-05");
  const remove = (id: string) =>
    operation(local.data, "accounts/" + id, "DELETE", {});
  assert.ok(refused(local.data, remove("bank")));
  assert.ok(!refused(local.data, remove("trip")));
  const create = operation(local.data, "accounts", "POST", {
    requestId: "11111111-1111-4111-8111-111111111111",
    title: "Caja",
  });
  assert.equal(create.id, "11111111-1111-4111-8111-111111111111");
  assert.deepEqual(create.body, { title: "Caja" });
  // A record created without connection behaves like one confirmed by the server.
  apply(local, create);
  const row = local.data.accounts.at(-1)!;
  assert.equal(row.state, "active");
  assert.equal(row.opening, 0);
  const series = operation(local.data, "plans", "POST", {
    title: "Sueldo",
    kind: "income",
    cents: 5,
    account: "bank",
    day: "2027-01-31",
    repeat: "monthly",
  });
  apply(local, series);
  assert.equal(forecast(local.data, "2027-01-10").income, 5);
});
