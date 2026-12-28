import { useEffect, useRef, useState } from "react";
import { Trash2, X } from "lucide-react";
import type { Data, Movement, Plan } from "./model";
import { today } from "./model";
import type { Values } from "./form";
import { flows, isDebt, rhythms, spendable } from "./finance";

export type MoneyState =
  | { kind: "movements"; item?: Movement; preset?: Partial<Movement> }
  | { kind: "plans"; item?: Plan; preset?: Partial<Plan> };
export function MoneyForm({
  form,
  data,
  busy,
  error,
  close,
  submit,
  remove,
}: {
  form: MoneyState;
  data: Data;
  busy: boolean;
  error: string;
  close: () => void;
  submit: (values: Values, another: boolean) => Promise<boolean>;
  remove: () => void;
}) {
  const { item } = form;
  const plan = form.kind === "plans" ? form.item : undefined;
  const from = { ...form.preset, ...item } as Partial<Movement & Plan>;
  const dialog = useRef<HTMLDialogElement>(null),
    amount = useRef<HTMLInputElement>(null);
  const [flow, change] = useState<keyof typeof flows>(from.kind ?? "expense"),
    [saved, tell] = useState("");
  const used = [from.account, from.target];
  const accounts = data.accounts.filter(
    (a) => a.state === "active" || used.includes(a.id),
  );
  const [account, pick] = useState(() => {
    const last = localStorage.praxisAccount;
    return (
      from.account ??
      (accounts.some((a) => a.id === last && !isDebt(a))
        ? last
        : ((accounts.find(spendable) ?? accounts.find((a) => !isDebt(a)))?.id ??
          ""))
    );
  });
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    dialog.current?.showModal();
    amount.current?.focus();
    return () => opener?.focus?.();
  }, []);
  const recurring = form.kind === "plans";
  const title = recurring
    ? item
      ? "Editar recurrente"
      : "Nuevo recurrente"
    : item
      ? "Editar movimiento"
      : "Nuevo movimiento";
  // Nobody buys lunch with a debt. Debts only take part in transfers.
  const options = accounts
    .filter((a) => flow === "transfer" || !isDebt(a) || used.includes(a.id))
    .map((a) => (
      <option key={a.id} value={a.id}>
        {a.title}
      </option>
    ));
  return (
    <dialog
      ref={dialog}
      className="editor"
      aria-labelledby="moneyTitle"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <form
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
            e.preventDefault();
            if (!busy) e.currentTarget.requestSubmit();
          }
        }}
        onSubmit={async (e) => {
          e.preventDefault();
          const target = e.currentTarget;
          const submitter = (e.nativeEvent as SubmitEvent)
            .submitter as HTMLButtonElement | null;
          const another = submitter?.value === "another";
          const v = Object.fromEntries(new FormData(target)) as Record<
            string,
            string
          >;
          const category = v.category || null;
          const name =
            v.title.trim() ||
            data.categories.find((c) => c.id === category)?.title ||
            flows[flow];
          const done = await submit(
            {
              title: name,
              kind: flow,
              day: v.day,
              cents: Math.round(Number(v.amount) * 100),
              account,
              target: v.target || null,
              category,
              project: v.project || null,
              detail: v.detail.trim(),
              // Editing a payment keeps the installment it covers.
              ...(!recurring &&
              flow === "transfer" &&
              from.debt &&
              [account, v.target].includes(from.debt)
                ? { debt: from.debt, installment: from.installment }
                : {}),
              ...(recurring
                ? {
                    repeat: v.repeat,
                    until: v.until || null,
                    auto: !!v.auto,
                    state: v.paused ? "paused" : "active",
                  }
                : {}),
            },
            another,
          );
          if (!done) return;
          localStorage.praxisAccount = account;
          if (another) {
            for (const field of ["amount", "title", "detail"])
              (target.elements.namedItem(field) as HTMLInputElement).value = "";
            tell("Guardado: " + name);
            amount.current?.focus();
          }
        }}
      >
        <div className="line">
          <h2 id="moneyTitle">{title}</h2>
          <button type="button" aria-label="Cerrar" onClick={close}>
            <X />
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        <small role="status">{saved}</small>
        <fieldset className="segments">
          <legend>Tipo</legend>
          {(Object.keys(flows) as (keyof typeof flows)[]).map((k) => (
            <label key={k}>
              <input
                type="radio"
                name="flow"
                value={k}
                checked={flow === k}
                onChange={() => {
                  change(k);
                  const now = accounts.find((a) => a.id === account);
                  if (k !== "transfer" && now && isDebt(now))
                    pick(accounts.find((a) => !isDebt(a))?.id ?? "");
                }}
              />
              {flows[k]}
            </label>
          ))}
        </fieldset>
        <div className="fields">
          <label className="half">
            Importe en USD
            <input
              ref={amount}
              className="amount"
              type="number"
              inputMode="decimal"
              name="amount"
              min="0.01"
              max="21474836.47"
              step="0.01"
              required
              defaultValue={from.cents ? from.cents / 100 : ""}
            />
          </label>
          <label className="half">
            {recurring ? "Primera fecha" : "Fecha"}
            <input
              type="date"
              name="day"
              required
              defaultValue={from.day ?? today()}
            />
            {recurring && !item && (
              <small>Si es pasada, también se registra desde ahí</small>
            )}
          </label>
          <label>
            Concepto
            <input
              name="title"
              maxLength={240}
              defaultValue={from.title}
              placeholder={
                recurring
                  ? "Sueldo, arriendo, internet…"
                  : "Si lo dejas vacío se usa la categoría"
              }
            />
          </label>
          <label className="half">
            {flow === "transfer"
              ? "Desde"
              : flow === "income"
                ? "Entra en"
                : "Se paga con"}
            <select
              name="account"
              required
              value={account}
              onChange={(e) => pick(e.target.value)}
            >
              {options}
            </select>
          </label>
          {flow === "transfer" ? (
            <label className="half">
              Hacia
              <select
                name="target"
                required
                key={account}
                defaultValue={
                  from.target && from.target !== account ? from.target : ""
                }
              >
                <option value="" disabled>
                  Elige una cuenta
                </option>
                {options.filter((o) => o.key !== account)}
              </select>
            </label>
          ) : (
            <label className="half">
              Categoría
              <select
                name="category"
                key={flow}
                defaultValue={from.category ?? ""}
              >
                <option value="">Sin categoría</option>
                {data.categories
                  .filter((c) => c.kind === flow)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
              </select>
            </label>
          )}
          {recurring && (
            <>
              <label className="half">
                Se repite
                <select name="repeat" defaultValue={from.repeat ?? "monthly"}>
                  {Object.entries(rhythms).map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="half">
                Hasta
                <input
                  type="date"
                  name="until"
                  defaultValue={from.until ?? ""}
                />
              </label>
              <label className="line option">
                <input
                  type="checkbox"
                  name="auto"
                  defaultChecked={from.auto ?? true}
                />
                <span>
                  Registrar solo al llegar la fecha
                  <small>
                    Desmárcalo si el importe cambia, como la luz. Te pediremos
                    confirmarlo.
                  </small>
                </span>
              </label>
              {plan && (
                <label className="line option">
                  <input
                    type="checkbox"
                    name="paused"
                    defaultChecked={plan.state === "paused"}
                  />
                  En pausa
                </label>
              )}
            </>
          )}
          <label>
            Proyecto
            <select name="project" defaultValue={from.project ?? ""}>
              <option value="">Sin proyecto</option>
              {data.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Notas
            <textarea
              name="detail"
              rows={2}
              maxLength={10000}
              defaultValue={from.detail}
            />
          </label>
        </div>
        <div className="formActions">
          {item && (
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
          <button className="primary" disabled={busy}>
            {busy ? "Guardando…" : "Guardar"}
          </button>
          {!item && !recurring && (
            <button value="another" disabled={busy}>
              Guardar y añadir otro
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}
