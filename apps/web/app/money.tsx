import { useState, type ReactNode } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Download,
  FileUp,
  HandCoins,
  Landmark,
  Plus,
  Repeat2,
  TriangleAlert,
} from "lucide-react";
import type { Account, Data, Entry, Movement, Plan } from "./model";
import { today } from "./model";
import type { FormState } from "./form";
import type { MoneyState } from "./money-form";
import { addDays, parse, periodName, periodOf, show } from "./dates";
import { download, toCsv } from "./csv";
import { fold } from "./network";
import { Ledger, money } from "./ledger";
import { StatementImport } from "./statement-import";
import { Debts, type DebtState } from "./debts";
import {
  accountKinds,
  balances,
  budgets,
  byCategory,
  flowOf,
  flows,
  forecast,
  inMonth,
  isDebt,
  pending,
  pendingDates,
  rhythms,
  shiftMonth,
} from "./finance";

const tabs = {
  summary: "Resumen",
  movements: "Movimientos",
  debts: "Deudas",
  plans: "Recurrentes",
  accounts: "Cuentas y metas",
  categories: "Presupuesto",
  ledger: "Libro",
};
export type MoneyTab = keyof typeof tabs;
export type Settle = (
  p: Plan,
  day: string,
  cents: number,
  skip: boolean,
) => void;
const icons = {
  income: ArrowDownLeft,
  expense: ArrowUpRight,
  transfer: ArrowLeftRight,
};
const signed = (m: { kind: string; cents: number }) =>
  (m.kind === "income" ? "+" : m.kind === "expense" ? "−" : "") +
  money(m.cents);
const monthName = (month: string) => periodName("month", month + "-01");

function Row({
  title,
  text,
  kind,
  cents,
  open,
}: {
  title: string;
  text: string;
  kind: keyof typeof flows;
  cents: number;
  open: () => void;
}) {
  const Icon = icons[kind];
  return (
    <button className="moneyRow" onClick={open}>
      <Icon aria-label={flows[kind]} />
      <span>
        {title}
        <small>{text}</small>
      </span>
      <b data-flow={kind}>{signed({ kind, cents })}</b>
    </button>
  );
}
export function Pending({
  data,
  settle,
  busy,
}: {
  data: Data;
  settle: Settle;
  busy: boolean;
}) {
  // One card per series, starting with its oldest date.
  const seen = new Set<string>();
  const list = pending(data, today()).filter(({ plan }) => {
    if (plan.auto || seen.has(plan.id)) return false;
    seen.add(plan.id);
    return true;
  });
  if (!list.length) return null;
  return (
    <section className="confirm" aria-label="Por confirmar">
      <h3>Por confirmar</h3>
      {list.map(({ plan, day }) => (
        <form
          key={plan.id + day}
          onSubmit={(e) => {
            e.preventDefault();
            const amount = new FormData(e.currentTarget).get("amount");
            settle(plan, day, Math.round(Number(amount) * 100), false);
          }}
        >
          <span>
            {plan.title}
            <small>
              {flows[plan.kind]} · {show(day)}
            </small>
          </span>
          <input
            type="number"
            name="amount"
            inputMode="decimal"
            min="0.01"
            max="21474836.47"
            step="0.01"
            required
            defaultValue={plan.cents / 100}
            aria-label={"Importe de " + plan.title}
          />
          <button className="primary" disabled={busy}>
            Registrar
          </button>
          <button
            type="button"
            disabled={busy}
            aria-label={"Omitir " + plan.title + " del " + show(day)}
            onClick={() => settle(plan, day, plan.cents, true)}
          >
            Omitir
          </button>
        </form>
      ))}
    </section>
  );
}
function Bar({
  value,
  max,
  label,
}: {
  value: number;
  max: number;
  label: string;
}) {
  return (
    <progress
      max={Math.max(max, 1)}
      value={Math.max(0, Math.min(value, max))}
      aria-label={label}
      data-over={value > max || undefined}
    />
  );
}
function History({ data, month }: { data: Data; month: string }) {
  const rows = Array.from({ length: 6 }, (_, i) => {
    const m = shiftMonth(month, i - 5);
    return { m, ...flowOf(inMonth(data.movements, m)) };
  });
  const top = Math.max(...rows.flatMap((r) => [r.income, r.expense]), 1);
  const short = (m: string) =>
    parse(m + "-01").toLocaleDateString("es", { month: "short" });
  return (
    <div className="widget wide">
      <h3>Últimos seis meses</h3>
      <div className="legend">
        <span data-series="income">Ingresos</span>
        <span data-series="expense">Gastos</span>
      </div>
      <div className="columns" aria-hidden="true">
        {rows.map((r) => (
          <div key={r.m}>
            <div className="plot">
              {(["income", "expense"] as const).map((k) => (
                <i
                  key={k}
                  data-series={k}
                  style={{ height: (r[k] / top) * 100 + "%" }}
                />
              ))}
              <span className="tip">
                <b>{monthName(r.m)}</b>
                Ingresos {money(r.income)}
                <br />
                Gastos {money(r.expense)}
              </span>
            </div>
            <small>{short(r.m)}</small>
          </div>
        ))}
      </div>
      <details>
        <summary>Ver como tabla</summary>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {["Mes", "Ingresos", "Gastos", "Diferencia"].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.m}>
                  <td>{monthName(r.m)}</td>
                  <td>{money(r.income)}</td>
                  <td>{money(r.expense)}</td>
                  <td>{money(r.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
const starter: [string, string[]][] = [
  ["income", ["Sueldo", "Otros ingresos"]],
  [
    "expense",
    [
      "Comida",
      "Transporte",
      "Vivienda",
      "Servicios",
      "Salud",
      "Educación",
      "Ocio",
      "Otros gastos",
    ],
  ],
];
export type Setup = { path: string; body: Record<string, unknown> }[];
function Start({
  data,
  begin,
  busy,
}: {
  data: Data;
  begin: (steps: Setup) => void;
  busy: boolean;
}) {
  return (
    <form
      className="focusCard"
      onSubmit={(e) => {
        e.preventDefault();
        const v = Object.fromEntries(new FormData(e.currentTarget));
        const cents = (name: string) => Math.round(Number(v[name] || 0) * 100);
        const bank = crypto.randomUUID(),
          salary =
            data.categories.find(
              (c) => c.title === "Sueldo" && c.kind === "income",
            )?.id ?? crypto.randomUUID();
        const steps: Setup = [
          {
            path: "accounts",
            body: {
              requestId: bank,
              title: "Banco",
              kind: "bank",
              opening: cents("bank"),
            },
          },
          {
            path: "accounts",
            body: { title: "Efectivo", kind: "cash", opening: cents("cash") },
          },
        ];
        for (const [kind, titles] of starter)
          for (const title of titles)
            if (
              !data.categories.some((c) => c.title === title && c.kind === kind)
            )
              steps.push({
                path: "categories",
                body: {
                  ...(title === "Sueldo" ? { requestId: salary } : {}),
                  title,
                  kind,
                },
              });
        if (cents("salary"))
          steps.push({
            path: "plans",
            body: {
              title: "Sueldo",
              kind: "income",
              cents: cents("salary"),
              account: bank,
              category: salary,
              day: v.day,
              repeat: v.repeat,
              auto: true,
            },
          });
        begin(steps);
      }}
    >
      <h2>Empecemos por lo que tienes hoy</h2>
      <p className="lead">
        Crearemos dos cuentas y unas categorías habituales. Todo se puede
        cambiar después.
      </p>
      <div className="fields">
        {[
          ["bank", "Saldo en el banco"],
          ["cash", "Efectivo que tienes"],
        ].map(([name, label]) => (
          <label className="half" key={name}>
            {label}
            <input
              name={name}
              type="number"
              inputMode="decimal"
              step="0.01"
              placeholder="0.00"
            />
          </label>
        ))}
        <label className="half">
          Sueldo que recibes
          <input
            name="salary"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            placeholder="0.00"
          />
          <small>El importe de cada pago</small>
        </label>
        <label className="half">
          Próximo pago
          <input
            name="day"
            type="date"
            required
            defaultValue={periodOf("month", today()).end}
          />
        </label>
        <label>
          Cada cuánto te pagan
          <select name="repeat" defaultValue="monthly">
            {Object.entries(rhythms).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="formActions">
        <button className="primary" disabled={busy}>
          Empezar
        </button>
      </div>
    </form>
  );
}

export function Money({
  data,
  tab,
  go,
  compose,
  form,
  settle,
  begin,
  busy,
  selected,
  explore,
  post,
  refresh,
  owe,
  pay,
  undo,
}: {
  data: Data;
  tab: MoneyTab;
  go: (t: MoneyTab) => void;
  compose: (s: MoneyState) => void;
  form: (f: FormState) => void;
  settle: Settle;
  begin: (steps: Setup) => void;
  busy: boolean;
  selected: string;
  explore: (id: string) => void;
  post: () => void;
  refresh: () => void;
  owe: (d: DebtState) => void;
  pay: (body: Record<string, unknown>) => void;
  undo: (m: Movement) => void;
}) {
  const now = today(),
    current = now.slice(0, 7);
  const [month, move] = useState(current),
    [filter, narrow] = useState<Record<string, string>>({}),
    [reading, open] = useState<string | null>(null);
  const total = balances(data, now);
  const account = (id: string | null) =>
    data.accounts.find((a) => a.id === id)?.title ?? "Cuenta";
  const text = (m: Movement | Plan) =>
    m.kind === "transfer"
      ? account(m.account) + " → " + account(m.target)
      : [
          data.categories.find((c) => c.id === m.category)?.title,
          account(m.account),
        ]
          .filter(Boolean)
          .join(" · ");
  const entry = (m: Movement) => (
    <Row
      key={m.id}
      title={m.title}
      text={text(m) + (m.day > now ? " · Programado" : "")}
      kind={m.kind}
      cents={m.cents}
      open={() => compose({ kind: "movements", item: m })}
    />
  );
  // The usual actions stay next to the content instead of only in the header.
  const actions = (
    <div className="actions">
      {(
        [
          ["expense", "Gasto"],
          ["income", "Ingreso"],
          ["transfer", "Transferir"],
        ] as const
      ).map(([kind, label]) => {
        const Icon = icons[kind];
        return (
          <button
            key={kind}
            className={kind === "expense" ? "primary" : undefined}
            onClick={() => compose({ kind: "movements", preset: { kind } })}
          >
            <Icon />
            {label}
          </button>
        );
      })}
      <button onClick={() => go("debts")}>
        <HandCoins />
        Pagar deuda
      </button>
    </div>
  );
  const picker = (
    <div className="line switcher">
      <button
        aria-label="Mes anterior"
        onClick={() => move(shiftMonth(month, -1))}
      >
        <ChevronLeft />
      </button>
      <h2>{monthName(month)}</h2>
      <button
        aria-label="Mes siguiente"
        onClick={() => move(shiftMonth(month, 1))}
      >
        <ChevronRight />
      </button>
      {month !== current && (
        <button onClick={() => move(current)}>Este mes</button>
      )}
    </div>
  );
  const spent = inMonth(data.movements, month);
  const list = budgets(data, month);
  const budget = ({ category, spent }: (typeof list)[number]) => {
    const left = category.budget_cents - spent;
    return (
      <button
        className="stack budget"
        key={category.id}
        onClick={() => form({ kind: "categories", item: category })}
      >
        <span className="line">
          {category.title}
          <small className={left < 0 ? "overdue" : undefined}>
            {left < 0 && <TriangleAlert />}
            {left < 0 ? "Excedido en " + money(-left) : "Quedan " + money(left)}
          </small>
        </span>
        <Bar value={spent} max={category.budget_cents} label={category.title} />
        <small>
          {money(spent)} de {money(category.budget_cents)}
        </small>
      </button>
    );
  };
  function summary(): ReactNode {
    const f = flowOf(spent);
    const plan = forecast(data, now);
    const { end } = periodOf("month", now);
    const next = pending(data, end)
      .filter((x) => x.day > now || x.plan.auto)
      .slice(0, 6);
    const spending = byCategory(data, spent).slice(0, 8);
    const net = data.accounts.reduce((n, a) => n + (total.get(a.id) ?? 0), 0);
    return (
      <>
        {actions}
        <Pending data={data} settle={settle} busy={busy} />
        {picker}
        <div className="stats">
          {[
            ["Disponible hoy", plan.available, "Banco y efectivo"],
            ["Ingresos del mes", f.income, ""],
            ["Gastos del mes", f.expense, ""],
            [
              "Diferencia",
              f.net,
              f.income > 0
                ? Math.round((f.net / f.income) * 100) + " % de lo que entró"
                : "",
            ],
          ].map(([label, value, note]) => (
            <div key={label}>
              <small>{label}</small>
              <h2>{money(Number(value))}</h2>
              <small>{note}</small>
            </div>
          ))}
        </div>
        <div className="widgets">
          {month === current && (
            <div className="widget">
              <h3>A fin de mes</h3>
              <span className="figure">{money(plan.end)}</span>
              <p className="lead">
                Lo disponible hoy, más {money(plan.income)} por entrar y menos{" "}
                {money(plan.expense)} por salir según tus recurrentes y deudas.
              </p>
              {next.map(({ plan: p, day }) => (
                <Row
                  key={p.id + day}
                  title={p.title}
                  text={show(day) + " · " + account(p.account)}
                  kind={p.kind}
                  cents={p.cents}
                  open={() => compose({ kind: "plans", item: p })}
                />
              ))}
            </div>
          )}
          <div className="widget">
            <h3>En qué se fue</h3>
            {spending.map((c) => (
              <div className="spend" key={c.id}>
                <span>{c.title}</span>
                <span>{money(c.cents)}</span>
                <Bar
                  value={c.cents}
                  max={spending[0].cents}
                  label={
                    c.title +
                    ": " +
                    Math.round((c.cents / f.expense) * 100) +
                    " % del gasto"
                  }
                />
              </div>
            ))}
            {!spending.length && (
              <p className="lead">Sin gastos en este mes.</p>
            )}
          </div>
          {list.length > 0 && (
            <div className="widget">
              <h3>Presupuesto</h3>
              {list.slice(0, 5).map(budget)}
            </div>
          )}
          <div className="widget">
            <h3>Patrimonio</h3>
            <span className="figure">{money(net)}</span>
            <p className="lead">Lo que tienes menos lo que debes, hoy.</p>
          </div>
          <History data={data} month={month} />
        </div>
      </>
    );
  }
  function movements(): ReactNode {
    const q = fold(filter.q ?? "");
    const rows = spent.filter(
      (m) =>
        (!filter.kind || m.kind === filter.kind) &&
        (!filter.account ||
          m.account === filter.account ||
          m.target === filter.account) &&
        (!filter.category || (m.category ?? "none") === filter.category) &&
        (!q || fold(m.title + " " + m.detail).includes(q)),
    );
    const f = flowOf(rows);
    const days = Array.from(new Set(rows.map((m) => m.day)));
    const select = (
      name: string,
      label: string,
      options: [string, string][],
    ) => (
      <select
        aria-label={label}
        value={filter[name] ?? ""}
        onChange={(e) => narrow({ ...filter, [name]: e.target.value })}
      >
        <option value="">{label}</option>
        {options.map(([id, title]) => (
          <option key={id} value={id}>
            {title}
          </option>
        ))}
      </select>
    );
    return (
      <>
        {actions}
        <div className="line heading">
          {picker}
          <button onClick={() => open("")}>
            <FileUp />
            Importar extracto
          </button>
        </div>
        <div className="filters">
          <input
            type="search"
            aria-label="Filtrar movimientos"
            placeholder="Filtrar por concepto…"
            value={filter.q ?? ""}
            onChange={(e) => narrow({ ...filter, q: e.target.value })}
          />
          {select("kind", "Todos los tipos", Object.entries(flows))}
          {select(
            "account",
            "Todas las cuentas",
            data.accounts.map((a) => [a.id, a.title]),
          )}
          {select("category", "Todas las categorías", [
            ...data.categories.map((c): [string, string] => [c.id, c.title]),
            ["none", "Sin categoría"],
          ])}
          <button
            disabled={!rows.length}
            onClick={() =>
              download(
                "praxis-movimientos-" + month + ".csv",
                toCsv([
                  [
                    "Fecha",
                    "Tipo",
                    "Concepto",
                    "Categoría",
                    "Cuenta",
                    "Hacia",
                    "USD",
                    "Notas",
                  ],
                  ...rows.map((m) => [
                    m.day,
                    flows[m.kind],
                    m.title,
                    data.categories.find((c) => c.id === m.category)?.title ??
                      "",
                    account(m.account),
                    m.target ? account(m.target) : "",
                    (m.cents / 100).toFixed(2),
                    m.detail,
                  ]),
                ]),
                "text/csv",
              )
            }
          >
            <Download />
            CSV
          </button>
        </div>
        <small>
          {rows.length} movimientos · Entró {money(f.income)} · Salió{" "}
          {money(f.expense)}
        </small>
        {days.map((day) => (
          <section className="moneyDay" key={day}>
            <h3>{show(day, { weekday: "long", month: "long" })}</h3>
            {rows.filter((m) => m.day === day).map(entry)}
          </section>
        ))}
        {!rows.length && (
          <div className="empty">
            <ArrowLeftRight />
            <h3>Sin movimientos</h3>
            Pulsa A en cualquier página para anotar uno.
          </div>
        )}
      </>
    );
  }
  function plans(): ReactNode {
    const monthly = (kind: string) =>
      data.plans
        .filter((p) => p.kind === kind && p.state === "active")
        .reduce(
          (n, p) =>
            n +
            p.cents *
              {
                weekly: 52 / 12,
                biweekly: 26 / 12,
                semimonthly: 2,
                monthly: 1,
                quarterly: 1 / 3,
                yearly: 1 / 12,
              }[p.repeat],
          0,
        );
    const next = (p: Plan) =>
      p.state === "paused"
        ? "En pausa"
        : (pendingDates(p, addDays(now, 800))[0] ?? "");
    return (
      <>
        <Pending data={data} settle={settle} busy={busy} />
        <div className="line switcher">
          <button onClick={() => compose({ kind: "plans" })}>
            <Plus />
            Recurrente
          </button>
          <small>
            Promedio al mes · Entra {money(monthly("income"))} · Sale{" "}
            {money(monthly("expense"))}
          </small>
        </div>
        {data.plans.map((p) => {
          const date = next(p);
          return (
            <Row
              key={p.id}
              title={p.title}
              text={[
                rhythms[p.repeat],
                text(p),
                date === "En pausa"
                  ? date
                  : date
                    ? "Próximo " + show(date, { year: "numeric" })
                    : "Terminado",
                p.auto ? "Automático" : "Con confirmación",
              ].join(" · ")}
              kind={p.kind}
              cents={p.cents}
              open={() => compose({ kind: "plans", item: p })}
            />
          );
        })}
        {!data.plans.length && (
          <div className="empty">
            <Repeat2 />
            <h3>Nada se repite todavía</h3>
            Añade tu sueldo, el arriendo, suscripciones o un ahorro fijo.
          </div>
        )}
      </>
    );
  }
  function accounts(): ReactNode {
    const card = (a: Account) => {
      const balance = total.get(a.id) ?? 0;
      return (
        <div className="goal" key={a.id} data-state={a.state}>
          <button
            className="goalTitle"
            onClick={() => form({ kind: "accounts", item: a })}
          >
            <b>{a.title}</b>
            <small>{accountKinds[a.kind]}</small>
          </button>
          <span className="figure">{money(balance)}</span>
          {(a.kind === "card" || a.kind === "loan") && (
            <small>{balance < 0 ? "Lo que debes" : "Sin deuda"}</small>
          )}
          {a.target_cents && (
            <>
              <Bar value={balance} max={a.target_cents} label={a.title} />
              <small>
                {Math.max(0, Math.round((balance / a.target_cents) * 100))} % de{" "}
                {money(a.target_cents)}
                {a.due && " · Hasta " + show(a.due, { year: "numeric" })}
              </small>
              {a.due && a.due > now && balance < a.target_cents && (
                <small>
                  Aparta{" "}
                  {money(
                    Math.ceil(
                      (a.target_cents - balance) /
                        Math.max(
                          1,
                          (Number(a.due.slice(0, 4)) -
                            Number(now.slice(0, 4))) *
                            12 +
                            Number(a.due.slice(5, 7)) -
                            Number(now.slice(5, 7)),
                        ),
                    ),
                  )}{" "}
                  al mes para llegar
                </small>
              )}
            </>
          )}
          <div className="line links">
            <button
              onClick={() => {
                narrow({ account: a.id });
                go("movements");
              }}
            >
              Movimientos
            </button>
            {a.state === "active" && (
              <button onClick={() => open(a.id)}>Importar extracto</button>
            )}
            {a.state === "active" && data.accounts.length > 1 && (
              <button
                onClick={() =>
                  compose({
                    kind: "movements",
                    preset: {
                      kind: "transfer",
                      target: a.id,
                      account: data.accounts.find(
                        (x) =>
                          x.id !== a.id && x.state === "active" && !isDebt(x),
                      )?.id,
                    },
                  })
                }
              >
                {a.kind === "card" || a.kind === "loan"
                  ? "Pagar"
                  : a.kind === "savings"
                    ? "Aportar"
                    : "Transferir aquí"}
              </button>
            )}
          </div>
        </div>
      );
    };
    const closed = data.accounts.filter(
      (a) => a.state === "archived" && !isDebt(a),
    );
    return (
      <>
        <div className="line switcher">
          <button onClick={() => form({ kind: "accounts" })}>
            <Plus />
            Cuenta
          </button>
          <button
            onClick={() =>
              form({ kind: "accounts", preset: { kind: "savings" } })
            }
          >
            <Plus />
            Meta de ahorro
          </button>
        </div>
        <div className="cards">
          {data.accounts
            .filter((a) => a.state === "active" && !isDebt(a))
            .map(card)}
        </div>
        {closed.length > 0 && (
          <details>
            <summary>Archivadas · {closed.length}</summary>
            <div className="cards">{closed.map(card)}</div>
          </details>
        )}
      </>
    );
  }
  function categories(): ReactNode {
    const limit = list.reduce((n, b) => n + b.category.budget_cents, 0);
    const used = list.reduce((n, b) => n + b.spent, 0);
    const chip = (kind: string) =>
      data.categories
        .filter((c) => c.kind === kind && !c.budget_cents)
        .map((c) => (
          <button
            key={c.id}
            onClick={() => form({ kind: "categories", item: c })}
          >
            {c.title}
          </button>
        ));
    return (
      <>
        {picker}
        <button onClick={() => form({ kind: "categories" })}>
          <Plus />
          Categoría
        </button>
        {list.length > 0 ? (
          <>
            <p className="lead">
              {money(used)} de {money(limit)} presupuestados.
            </p>
            {list.map(budget)}
          </>
        ) : (
          <p className="lead">
            Abre una categoría de gasto y ponle un límite mensual.
          </p>
        )}
        <h3>Gastos sin límite</h3>
        <div className="line links">{chip("expense")}</div>
        <h3>Ingresos</h3>
        <div className="line links">{chip("income")}</div>
      </>
    );
  }
  function ledger(): ReactNode {
    const book = (id: string | null) => {
      const kind = data.accounts.find((a) => a.id === id)?.kind;
      return kind === "cash"
        ? "Caja"
        : kind === "card" || kind === "loan"
          ? "Pasivos"
          : kind === "bank"
            ? "Banco"
            : "Otros activos";
    };
    // Movements appear as entries so that the book is complete.
    const entries: Entry[] = [
      ...data.journal,
      ...data.movements.map((m) => ({
        id: m.id,
        title: m.title,
        project: m.project,
        day: m.day,
        cents: m.cents,
        debit:
          m.kind === "expense"
            ? "Gastos"
            : book(m.kind === "income" ? m.account : m.target),
        credit: m.kind === "income" ? "Ingresos" : book(m.account),
      })),
    ].sort((a, b) => b.day.localeCompare(a.day));
    return (
      <>
        <p className="lead">
          Tus movimientos como partida doble, junto con los asientos manuales.
          Los asientos manuales no cambian el saldo de tus cuentas y los saldos
          iniciales no figuran aquí.
        </p>
        <button onClick={post}>
          <Plus />
          Asiento manual
        </button>
        <Ledger
          entries={entries}
          selected={selected}
          explore={(id) => {
            const item = data.movements.find((m) => m.id === id);
            if (item) compose({ kind: "movements", item });
            else explore(id);
          }}
        />
      </>
    );
  }
  const debts = () => (
    <Debts
      data={data}
      busy={busy}
      edit={owe}
      compose={compose}
      pay={pay}
      undo={undo}
      start={() => go("summary")}
    />
  );
  const content = {
    debts,
    summary,
    movements,
    plans,
    accounts,
    categories,
    ledger,
  };
  // Debts can be noted before the guided start.
  const fresh = data.accounts.every(isDebt);
  if (fresh && tab !== "ledger" && tab !== "debts")
    return (
      <>
        <Start data={data} begin={begin} busy={busy} />
        <button onClick={() => go("debts")}>
          <HandCoins />
          Anotar mis deudas
        </button>
        {data.journal.length > 0 && (
          <button onClick={() => go("ledger")}>
            <Landmark />
            Ver el libro
          </button>
        )}
      </>
    );
  return (
    <>
      <div className="tabs" role="group" aria-label="Secciones de dinero">
        {(Object.keys(tabs) as MoneyTab[]).map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => go(t)}>
            {tabs[t]}
          </button>
        ))}
      </div>
      {content[tab]()}
      {reading !== null && (
        <StatementImport
          data={data}
          initial={reading}
          close={() => open(null)}
          done={refresh}
        />
      )}
    </>
  );
}
