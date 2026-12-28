import { useEffect, useRef, useState } from "react";
import {
  Archive,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  HandCoins,
  Pencil,
  Plus,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import type { Account, Data, Movement } from "./model";
import { today } from "./model";
import type { Values } from "./form";
import type { MoneyState } from "./money-form";
import { periodOf, show } from "./dates";
import { money } from "./ledger";
import {
  balances,
  debtOf,
  dueInstallments,
  isDebt,
  rhythms,
  schedule,
  spendable,
  type Installment,
} from "./finance";

export type DebtState = { item?: Account; kind?: "loan" | "receivable" };
const dated = (day: string) => show(day, { year: "numeric" });

export function Debts({
  data,
  busy,
  edit,
  compose,
  pay,
  undo,
  start,
}: {
  data: Data;
  busy: boolean;
  edit: (d: DebtState) => void;
  compose: (s: MoneyState) => void;
  pay: (body: Values) => void;
  undo: (m: Movement) => void;
  start: () => void;
}) {
  const sources = data.accounts.filter(
    (a) => spendable(a) && a.state === "active",
  );
  const [from, pick] = useState(() => {
    const last = localStorage.praxisAccount;
    return sources.some((a) => a.id === last) ? last : "";
  });
  const source = sources.find((a) => a.id === from) ?? sources[0];
  const now = today();
  const total = balances(data, now);
  const debts = data.accounts.filter(isDebt).map((a) => ({
    a,
    ...debtOf(data, a),
    list: schedule(data, a),
  }));
  const active = debts.filter((d) => d.a.state === "active" && d.left > 0),
    closed = debts.filter((d) => d.a.state !== "active" || !d.left);
  const cards = data.accounts.filter(
    (a) => a.kind === "card" && a.state === "active" && total.get(a.id)! < 0,
  );
  const sum = (kind: string) =>
    active.reduce((n, d) => n + (d.a.kind === kind ? d.left : 0), 0);
  const month = dueInstallments(data, periodOf("month", now).end)
    .filter((x) => x.debt.kind === "loan")
    .reduce((n, x) => n + x.cents, 0);
  const transfer = (a: Account) =>
    a.kind === "receivable"
      ? { kind: "transfer" as const, account: a.id, target: source?.id }
      : { kind: "transfer" as const, account: source?.id, target: a.id };
  const free = (a: Account, cents?: number) =>
    compose({
      kind: "movements",
      preset: {
        ...transfer(a),
        cents,
        title: (a.kind === "receivable" ? "Cobro · " : "Pago · ") + a.title,
      },
    });
  const settle = (a: Account, x: Installment) =>
    pay({
      ...transfer(a),
      title: ("Cuota " + x.n + " · " + a.title).slice(0, 240),
      day: now,
      cents: x.cents,
      debt: a.id,
      installment: x.n,
    });
  const line = (a: Account, x: Installment) => {
    const late = !x.payment && x.day < now;
    return (
      <li key={x.n}>
        <button
          className="pay"
          role="checkbox"
          aria-checked={!!x.payment}
          aria-label={"Cuota " + x.n + " de " + a.title + " pagada"}
          disabled={busy || (!x.payment && (!x.cents || !source))}
          onClick={() => (x.payment ? undo(x.payment) : settle(a, x))}
        >
          <Check />
        </button>
        <span>
          Cuota {x.n}
          <small className={late && x.cents ? "overdue" : undefined}>
            {x.payment
              ? "Pagada el " + dated(x.payment.day)
              : !x.cents
                ? "Cubierta con tus abonos"
                : (late ? "Venció el " : "Vence el ") + dated(x.day)}
          </small>
        </span>
        <b>{money(x.cents)}</b>
        {x.payment && (
          <button
            aria-label={"Corregir el pago de la cuota " + x.n}
            onClick={() => compose({ kind: "movements", item: x.payment })}
          >
            <Pencil />
          </button>
        )}
      </li>
    );
  };
  const card = ({
    a,
    total,
    paid,
    left,
    list,
    payments,
  }: (typeof debts)[0]) => {
    const next = list.find((x) => !x.payment && x.cents > 0);
    const late = !!next && next.day < now;
    const loose = payments.filter((m) => !m.debt);
    const done = list.filter((x) => x.payment || !x.cents).length;
    const collect = a.kind === "receivable";
    return (
      <div className="goal debt" key={a.id} data-late={late || undefined}>
        <button className="goalTitle" onClick={() => edit({ item: a })}>
          <b>{a.title}</b>
          <Pencil aria-label="Editar" />
        </button>
        <small>
          {(collect ? "Te debe " : "Le debes a ") + (a.party || "alguien")}
        </small>
        <span className="figure">{money(left)}</span>
        <progress
          max={Math.max(total, 1)}
          value={Math.min(paid, total)}
          aria-label={"Avance de " + a.title}
        />
        <small>
          {money(paid)} de {money(total)}
          {a.installments
            ? " · " + done + " de " + a.installments + " cuotas"
            : ""}
        </small>
        {next && (
          <p className={late ? "overdue" : undefined}>
            {next.n ? "Cuota " + next.n : collect ? "Cobro" : "Pago"} de{" "}
            {money(next.cents)}, {late ? "venció" : "vence"} el{" "}
            {dated(next.day)}
          </p>
        )}
        {left > 0 && (
          <div className="actions">
            {next && next.n > 0 ? (
              <button
                className="primary"
                disabled={busy || !source}
                aria-label={
                  "Marcar cuota " + next.n + " de " + a.title + " como pagada"
                }
                onClick={() => settle(a, next)}
              >
                <Check />
                Cuota {next.n} pagada
              </button>
            ) : (
              <button
                className="primary"
                disabled={busy || !source}
                aria-label={
                  (collect ? "Me pagó todo: " : "Pagué todo: ") + a.title
                }
                onClick={() => free(a, left)}
              >
                <Check />
                {collect ? "Me pagó todo" : "Pagué todo"}
              </button>
            )}
            <button
              disabled={busy || !source}
              aria-label={"Anotar abono de " + a.title}
              onClick={() => free(a)}
            >
              <HandCoins />
              Abono
            </button>
          </div>
        )}
        {(list.some((x) => x.n) || loose.length > 0) && (
          <details>
            <summary>
              {list.some((x) => x.n) ? "Todas las cuotas" : "Pagos anotados"}
            </summary>
            <ul className="installments">
              {list.filter((x) => x.n).map((x) => line(a, x))}
              {loose.map((m) => (
                <li key={m.id}>
                  <button
                    className="pay"
                    aria-label={"Deshacer " + m.title}
                    disabled={busy}
                    onClick={() => undo(m)}
                  >
                    <Undo2 />
                  </button>
                  <span>
                    {m.title}
                    <small>{dated(m.day)}</small>
                  </span>
                  <b>{money(m.cents)}</b>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    );
  };
  const group = (kind: string, title: string) => {
    const list = active
      .filter((d) => d.a.kind === kind)
      .sort((x, y) => {
        const day = (d: (typeof debts)[0]) =>
          d.list.find((i) => !i.payment && i.cents > 0)?.day ?? "9";
        return day(x).localeCompare(day(y));
      });
    return (
      list.length > 0 && (
        <>
          <h3>{title}</h3>
          <div className="cards">{list.map(card)}</div>
        </>
      )
    );
  };
  return (
    <>
      <div className="actions">
        <button className="primary" onClick={() => edit({ kind: "loan" })}>
          <Plus />
          Debo dinero
        </button>
        <button onClick={() => edit({ kind: "receivable" })}>
          <Plus />
          Me deben
        </button>
      </div>
      {(active.length > 0 || cards.length > 0) && (
        <div className="stats three">
          {[
            [
              "Debes",
              sum("loan") - cards.reduce((n, a) => n + total.get(a.id)!, 0),
            ],
            ["Por pagar este mes", month],
            ["Te deben", sum("receivable")],
          ].map(([label, value]) => (
            <div key={label}>
              <small>{label}</small>
              <h2>{money(Number(value))}</h2>
            </div>
          ))}
        </div>
      )}
      {active.length > 0 &&
        (source ? (
          <label className="paySource">
            Cuenta para pagar y cobrar
            <select
              value={source.id}
              onChange={(e) => {
                pick(e.target.value);
                localStorage.praxisAccount = e.target.value;
              }}
            >
              {sources.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="lead" role="note">
            Para marcar pagos falta saber desde qué cuenta sale el dinero.{" "}
            <button className="inline" onClick={start}>
              Añadir mis cuentas
            </button>
          </p>
        ))}
      {group("loan", "Lo que debo")}
      {cards.length > 0 && (
        <>
          <h3>Tarjetas</h3>
          <div className="cards">
            {cards.map((a) => (
              <div className="goal" key={a.id}>
                <b>{a.title}</b>
                <span className="figure">{money(-total.get(a.id)!)}</span>
                <div className="actions">
                  <button
                    className="primary"
                    disabled={!source}
                    aria-label={"Pagar " + a.title}
                    onClick={() => free(a, -total.get(a.id)!)}
                  >
                    <Check />
                    Pagar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
      {group("receivable", "Lo que me deben")}
      {!debts.length && !cards.length && (
        <div className="empty">
          <HandCoins />
          <h3>Sin deudas anotadas</h3>
          Anota a quién le debes, cuánto y en cuántas cuotas. Después marcas
          cada una al pagarla.
        </div>
      )}
      {closed.length > 0 && (
        <details>
          <summary>Saldadas y archivadas · {closed.length}</summary>
          <div className="cards">{closed.map(card)}</div>
        </details>
      )}
    </>
  );
}

export function DebtForm({
  form,
  busy,
  error,
  used,
  close,
  submit,
  remove,
}: {
  form: DebtState;
  busy: boolean;
  error: string;
  used: boolean;
  close: () => void;
  submit: (values: Values) => void;
  remove: () => void;
}) {
  const { item } = form;
  const dialog = useRef<HTMLDialogElement>(null);
  const [kind, turn] = useState(item?.kind ?? form.kind ?? "loan"),
    [split, divide] = useState(!!item?.installments),
    [amount, write] = useState(item ? String(item.opening / 100) : ""),
    [count, number] = useState(String(item?.installments ?? 12)),
    [repeat, rhythm] = useState(item?.repeat ?? "monthly"),
    [due, date] = useState(item?.due ?? "");
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    dialog.current?.showModal();
    dialog.current
      ?.querySelector<HTMLInputElement>("input[name=title]")
      ?.focus();
    return () => opener?.focus?.();
  }, []);
  const cents = Math.round(Number(amount) * 100);
  const n = Number(count);
  const each = split && cents > 0 && n > 0 ? Math.ceil(cents / n) : 0;
  const collect = kind === "receivable";
  const send = (target: HTMLFormElement, state?: "archived" | "active") => {
    const v = Object.fromEntries(new FormData(target)) as Record<
      string,
      string
    >;
    submit({
      title: v.title.trim(),
      party: v.party.trim(),
      kind,
      opening: cents,
      due: due || null,
      installments: split ? n : null,
      repeat: split ? repeat : null,
      target_cents: item?.target_cents ?? null,
      state: state ?? item?.state ?? "active",
      detail: v.detail.trim(),
    });
  };
  const choice = (
    name: string,
    legend: string,
    value: string,
    options: [string, string][],
    change: (v: string) => void,
  ) => (
    <fieldset className="segments">
      <legend>{legend}</legend>
      {options.map(([id, label]) => (
        <label key={id}>
          <input
            type="radio"
            name={name}
            value={id}
            checked={value === id}
            onChange={() => change(id)}
          />
          {label}
        </label>
      ))}
    </fieldset>
  );
  return (
    <dialog
      ref={dialog}
      className="editor"
      aria-labelledby="debtTitle"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(e.currentTarget);
        }}
      >
        <div className="line">
          <h2 id="debtTitle">{item ? "Editar deuda" : "Nueva deuda"}</h2>
          <button type="button" aria-label="Cerrar" onClick={close}>
            <X />
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        {!used &&
          choice(
            "side",
            "Quién debe",
            kind,
            [
              ["loan", "Yo debo"],
              ["receivable", "Me deben"],
            ],
            (v) => turn(v as Account["kind"]),
          )}
        <div className="fields">
          <label className="half">
            Concepto
            <input
              name="title"
              required
              maxLength={240}
              defaultValue={item?.title}
              placeholder="Laptop, préstamo…"
            />
          </label>
          <label className="half">
            {collect ? "Quién me debe" : "A quién le debo"}
            <input
              name="party"
              maxLength={160}
              defaultValue={item?.party ?? ""}
            />
          </label>
          <label>
            {item ? "Deuda inicial en USD" : "Cuánto falta por pagar en USD"}
            <input
              className="amount"
              type="number"
              inputMode="decimal"
              min="0.01"
              max="21474836.47"
              step="0.01"
              required
              value={amount}
              onChange={(e) => write(e.target.value)}
            />
            <small>Incluye los intereses si ya los conoces</small>
          </label>
        </div>
        {choice(
          "split",
          "Cómo se paga",
          split ? "split" : "once",
          [
            ["once", "Sin cuotas"],
            ["split", "En cuotas"],
          ],
          (v) => divide(v === "split"),
        )}
        <div className="fields">
          {split && (
            <>
              <label className="half">
                Cuántas cuotas faltan
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="600"
                  step="1"
                  required
                  value={count}
                  onChange={(e) => number(e.target.value)}
                />
              </label>
              <label className="half">
                Cada cuánto
                <select
                  value={repeat}
                  onChange={(e) => rhythm(e.target.value as typeof repeat)}
                >
                  {Object.entries(rhythms).map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          <label>
            {split ? "Próxima cuota" : "Fecha límite"}
            <input
              type="date"
              required={split}
              value={due}
              onChange={(e) => date(e.target.value)}
            />
          </label>
          {each > 0 && (
            <p className="lead" role="status">
              {n} {n === 1 ? "cuota" : "cuotas"} de {money(each)}
              {each * n !== cents &&
                ". La última será de " +
                  money(Math.max(0, cents - each * (n - 1)))}
            </p>
          )}
          <label>
            Notas
            <textarea
              name="detail"
              rows={2}
              maxLength={10000}
              defaultValue={item?.detail}
            />
          </label>
        </div>
        <div className="formActions">
          {item && !used && (
            <button
              type="button"
              className="danger"
              disabled={busy}
              onClick={remove}
            >
              <Trash2 />
              Eliminar
            </button>
          )}
          {item && used && (
            <button
              type="button"
              disabled={busy}
              onClick={(e) => {
                const f = e.currentTarget.form!;
                if (f.reportValidity())
                  send(f, item.state === "active" ? "archived" : "active");
              }}
            >
              <Archive />
              {item.state === "active" ? "Archivar" : "Reactivar"}
            </button>
          )}
          <button className="primary" disabled={busy}>
            {collect ? <ArrowDownLeft /> : <ArrowUpRight />}
            {busy ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
