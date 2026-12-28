import type { Entry } from "./model";
import { accounts } from "./records";
const usd = new Intl.NumberFormat("es-EC", {
  style: "currency",
  currency: "USD",
});
export const money = (cents: number) => usd.format(cents / 100);
export function Ledger({
  entries,
  selected,
  explore,
}: {
  entries: Entry[];
  selected: string;
  explore: (id: string) => void;
}) {
  const [cash, bank, income, expense] = accounts.map((a) =>
    entries.reduce(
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
      <h3>Libro diario</h3>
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
          Registra un ingreso, gasto o transferencia para empezar.
        </p>
      )}
    </>
  );
}
