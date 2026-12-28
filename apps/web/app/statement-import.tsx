import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import type { Data } from "./model";
import { api, today } from "./model";
import { show } from "./dates";
import { money } from "./ledger";
import { isDebt } from "./finance";
import { direct } from "./offline/client";
import {
  columns,
  decode,
  fromStatement,
  keyOf,
  layoutOf,
  looksMonthFirst,
  openSheet,
  outcome,
  readStatement,
  toMovements,
  type Column,
  type Layout,
  type Line,
  type Sheet,
} from "./statement";

const page = 100;
export function StatementImport({
  data,
  initial,
  close,
  done,
}: {
  data: Data;
  initial: string;
  close: () => void;
  done: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const accounts = data.accounts.filter((a) => a.state === "active");
  const own = accounts.filter((a) => !isDebt(a));
  const [id, pick] = useState(initial || (own[0]?.id ?? "")),
    [sheet, load] = useState<Sheet | null>(null),
    [map, assign] = useState<Layout>({}),
    [monthFirst, order] = useState(false),
    [positive, invert] = useState<boolean | null>(null),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [report, tell] = useState(""),
    [limit, extend] = useState(page);
  // Decisions belong to one reading of the file. A new reading starts again.
  const [choices, choose] = useState<Record<number, string>>({}),
    [ticks, tick] = useState<Record<number, boolean>>({}),
    [adjust, settle] = useState<boolean | null>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    ref.current?.showModal();
    return () => opener?.focus?.();
  }, []);
  const account = accounts.find((a) => a.id === id);
  const debt = account?.kind === "card" || account?.kind === "loan";
  const positiveIsExpense = positive ?? debt;
  const lines = useMemo(
    () =>
      sheet && account
        ? readStatement(
            sheet,
            map,
            { monthFirst, positiveIsExpense },
            account,
            data,
          )
        : [],
    [sheet, map, monthFirst, positiveIsExpense, account, data],
  );
  function restart() {
    choose({});
    tick({});
    settle(null);
    extend(page);
  }
  const good = lines.filter((l) => !l.problem),
    wrong = lines.filter((l) => l.problem),
    chosen = good.filter((l) => ticks[l.line] ?? !l.match),
    recorded = good.filter((l) => l.match).length;
  const result = account && outcome(lines, chosen, account, data, today());
  const first = !data.movements.some(
    (m) => fromStatement(m) && (m.account === id || m.target === id),
  );
  const fix = adjust ?? first;
  const choiceOf = (l: Line) => choices[l.line] ?? l.category;
  function classify(line: Line, value: string) {
    const next = { ...choices, [line.line]: value };
    // The same shop usually gets the same answer. Earlier decisions are kept.
    for (const l of good)
      if (
        choices[l.line] === undefined &&
        l.cents > 0 === line.cents > 0 &&
        keyOf(l.title) === keyOf(line.title)
      )
        next[l.line] = value;
    choose(next);
  }
  async function send() {
    if (!account || !result) return;
    wait(true);
    fail("");
    let saved = "";
    try {
      const movements = await toMovements(
        chosen.map((line) => ({ line, choice: choiceOf(line) })),
        account,
        data.movements,
      );
      const { added } = await direct("import", "POST", { movements });
      saved = added + " movimientos importados en " + account.title + ".";
      if (fix && result.gap) {
        const opening = account.opening + (debt ? -result.gap : result.gap);
        await api(
          "accounts/" + account.id,
          {
            title: account.title,
            kind: account.kind,
            target_cents: account.target_cents,
            due: account.due,
            state: account.state,
            detail: account.detail,
            party: account.party ?? "",
            installments: account.installments ?? null,
            repeat: account.repeat ?? null,
            opening,
          },
          "PUT",
          account.revision,
        );
        saved += " Saldo inicial ajustado a " + money(opening) + ".";
      }
      tell(saved);
      done();
    } catch (e) {
      if (saved) {
        tell(saved + " No se pudo ajustar el saldo inicial. Edita la cuenta.");
        done();
      } else fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const row = (l: Line) => {
    const income = l.cents > 0;
    const included = ticks[l.line] ?? !l.match;
    return (
      <li key={l.line} data-off={!included || undefined}>
        <input
          type="checkbox"
          checked={included}
          aria-label={"Importar " + l.title + " del " + show(l.day)}
          onChange={() => tick({ ...ticks, [l.line]: !included })}
        />
        <span>
          {l.title}
          <small>
            {[
              show(l.day, { year: "numeric" }),
              l.match && "Ya anotado como «" + l.match + "»",
              l.plan && "Corresponde a «" + l.plan.title + "»",
            ]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </span>
        <b data-flow={income ? "income" : "expense"}>
          {income ? "+" : "−"}
          {money(Math.abs(l.cents))}
        </b>
        <select
          aria-label={"Clasificar " + l.title + " del " + show(l.day)}
          disabled={!included}
          value={choiceOf(l)}
          onChange={(e) => classify(l, e.target.value)}
        >
          <option value="">Sin categoría</option>
          <optgroup label="Categorías">
            {data.categories
              .filter((c) => c.kind === (income ? "income" : "expense"))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
          </optgroup>
          {accounts.length > 1 && (
            <optgroup label="Es una transferencia">
              {accounts
                .filter((a) => a.id !== id)
                .map((a) => (
                  <option key={a.id} value={"to:" + a.id}>
                    {income ? "Desde " : "Hacia "}
                    {a.title}
                  </option>
                ))}
            </optgroup>
          )}
        </select>
      </li>
    );
  };
  const both = map.debit !== undefined || map.credit !== undefined;
  return (
    <dialog
      ref={ref}
      className="editor statement"
      aria-labelledby="statementTitle"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="line">
        <h2 id="statementTitle">Importar extracto</h2>
        <button aria-label="Cerrar" disabled={busy} onClick={close}>
          <X />
        </button>
      </div>
      {report ? (
        <>
          <p role="status">{report}</p>
          <button className="primary" onClick={close}>
            Listo
          </button>
        </>
      ) : (
        <>
          <div className="fields">
            <label className="half">
              Cuenta
              <select
                value={id}
                onChange={(e) => {
                  pick(e.target.value);
                  restart();
                }}
              >
                {own.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="half">
              Archivo CSV del banco
              <input
                type="file"
                accept=".csv,.txt,.tsv,text/csv,text/plain"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  fail("");
                  load(null);
                  restart();
                  try {
                    if (file.size > 5e6) throw Error("El archivo supera 5 MB.");
                    const next = openSheet(
                      decode(new Uint8Array(await file.arrayBuffer())),
                    );
                    if (!next)
                      throw Error("No se encontraron filas en el archivo.");
                    if (next.rows.length > 5000)
                      throw Error(
                        "El archivo tiene más de 5000 filas. Divídelo por períodos.",
                      );
                    const layout = layoutOf(next.header);
                    load(next);
                    assign(layout);
                    order(
                      layout.day !== undefined &&
                        looksMonthFirst(
                          next.rows.map((r) => r[layout.day!] ?? ""),
                        ),
                    );
                  } catch (x) {
                    fail((x as Error).message);
                  }
                }}
              />
            </label>
          </div>
          <small>
            Descárgalo desde la web de tu banco. El archivo se lee en este
            equipo y solo se guardan los movimientos que elijas.
          </small>
          {sheet && (
            <>
              <details open={!good.length}>
                <summary>Columnas y formato</summary>
                <div className="fields">
                  {(Object.keys(columns) as Column[]).map((c) => (
                    <label key={c} className="half">
                      {columns[c]}
                      <select
                        value={map[c] ?? ""}
                        onChange={(e) => {
                          restart();
                          assign({
                            ...map,
                            [c]:
                              e.target.value === ""
                                ? undefined
                                : Number(e.target.value),
                          });
                        }}
                      >
                        <option value="">No está</option>
                        {sheet.header.map((h, i) => (
                          <option key={i} value={i}>
                            {h || "Columna " + (i + 1)}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                  <label className="half">
                    Orden de la fecha
                    <select
                      value={monthFirst ? "month" : "day"}
                      onChange={(e) => {
                        restart();
                        order(e.target.value === "month");
                      }}
                    >
                      <option value="day">Día, mes, año</option>
                      <option value="month">Mes, día, año</option>
                    </select>
                  </label>
                  {!both && (
                    <label className="half">
                      Un importe positivo es
                      <select
                        value={positiveIsExpense ? "expense" : "income"}
                        onChange={(e) => {
                          restart();
                          invert(e.target.value === "expense");
                        }}
                      >
                        <option value="income">Dinero que entra</option>
                        <option value="expense">Dinero que sale</option>
                      </select>
                    </label>
                  )}
                </div>
              </details>
              <p role="status">
                Para importar: {chosen.length} · Ya anotados: {recorded} · Filas
                sin movimiento: {wrong.length}
              </p>
              <ul className="lines">{good.slice(0, limit).map(row)}</ul>
              {good.length > limit && (
                <button onClick={() => extend(limit + page)}>
                  Ver más, quedan {good.length - limit}
                </button>
              )}
              {wrong.length > 0 && (
                <details>
                  <summary>Filas sin movimiento · {wrong.length}</summary>
                  <ul className="preview">
                    {wrong.slice(0, 50).map((l) => (
                      <li key={l.line}>
                        Fila {l.line}. {l.problem}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              {result && good.length > 0 && (
                <div className="settlement">
                  {result.bank !== null && (
                    <p>
                      El {show(result.day)} el banco indica{" "}
                      <b>{money(result.bank)}</b> y PRAXIS tendría{" "}
                      <b>{money(result.after)}</b>.
                      {result.gap === 0 && " Coinciden."}
                    </p>
                  )}
                  {result.gap !== 0 && (
                    <label className="line option">
                      <input
                        type="checkbox"
                        checked={fix}
                        onChange={() => settle(!fix)}
                      />
                      <span>
                        {result.bank === null
                          ? "Mantener el saldo de hoy en " + money(result.now)
                          : "Ajustar el saldo inicial para que coincida"}
                        <small>
                          {result.bank === null
                            ? "Márcalo si el saldo que escribiste ya incluía estos movimientos."
                            : "Si no lo ajustas, la diferencia de " +
                              money(result.gap) +
                              " puede ser un movimiento que falta."}
                        </small>
                      </span>
                    </label>
                  )}
                </div>
              )}
              <div className="formActions">
                <button
                  className="primary"
                  disabled={busy || !chosen.length}
                  onClick={send}
                >
                  {busy
                    ? "Importando…"
                    : "Importar " + chosen.length + " en " + account?.title}
                </button>
              </div>
            </>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </dialog>
  );
}
