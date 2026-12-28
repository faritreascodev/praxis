import { useState } from "react";
import { Download } from "lucide-react";
import { type Entry, today } from "./model";
import { download, toCsv } from "./csv";
import { accounts } from "./records";
const usd = new Intl.NumberFormat("es-EC", {
  style: "currency",
  currency: "USD",
});
export const money = (cents: number) =>
  (cents < 0 ? "−" : "") + usd.format(Math.abs(cents) / 100);
export function Ledger({
  entries: all,
  selected,
  explore,
}: {
  entries: Entry[];
  selected: string;
  explore: (id: string) => void;
}) {
  const [month, set] = useState("");
  const entries = month ? all.filter((j) => j.day.startsWith(month)) : all;
  // Balances accumulate up to the end of the period. Income and expenses belong to it.
  const upTo = month ? all.filter((j) => j.day.slice(0, 7) <= month) : all;
  const [cash, bank, income, expense] = accounts.map((a, i) =>
    (i < 2 ? upTo : entries).reduce(
      (sum, j) =>
        sum + (j.debit === a ? j.cents : j.credit === a ? -j.cents : 0),
      0,
    ),
  );
  return (
    <>
      <div className="stats">
        {[
          ["Caja y banco", money(cash + bank)],
          ["Ingresos", money(-income)],
          ["Gastos", money(expense)],
          ["Resultado", money(-income - expense)],
        ].map(([label, total]) => (
          <div key={label}>
            <small>{label}</small>
            <h2>{total}</h2>
          </div>
        ))}
      </div>
      <div className="line switcher">
        <h3>Libro diario</h3>
        <label className="month">
          Mes
          <input
            type="month"
            value={month}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        {month && <button onClick={() => set("")}>Ver todo</button>}
        <button
          disabled={!entries.length}
          onClick={() =>
            download(
              "praxis-diario-" + (month || today()) + ".csv",
              toCsv([
                ["Fecha", "Concepto", "Debe", "Haber", "USD"],
                ...entries.map((j) => [
                  j.day,
                  j.title,
                  j.debit,
                  j.credit,
                  (j.cents / 100).toFixed(2),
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
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {["Fecha", "Concepto", "Debe", "Haber", "USD"].map((s) => (
                <th key={s}>{s}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {entries.map((j) => (
              <tr
                key={j.id}
                aria-current={j.id === selected}
                ref={(el) => {
                  if (el && j.id === selected)
                    el.scrollIntoView({ block: "nearest" });
                }}
              >
                <td>{j.day}</td>
                <td>
                  <button title="Ver en el grafo" onClick={() => explore(j.id)}>
                    {j.title}
                  </button>
                </td>
                <td>{j.debit}</td>
                <td>{j.credit}</td>
                <td>{money(j.cents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!entries.length && (
        <p className="empty">
          {all.length
            ? "No hay asientos en ese mes."
            : "Registra un ingreso, gasto o transferencia para empezar."}
        </p>
      )}
    </>
  );
}
