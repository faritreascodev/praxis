import type { Account, Data, Movement } from "./model";
import { parseCsv, separators } from "./csv.ts";
import { addDays, daysBetween } from "./dates.ts";
import { balances, pendingDates } from "./finance.ts";
import { fold } from "./network.ts";

export const columns = {
  day: "Fecha",
  title: "Concepto",
  amount: "Importe",
  debit: "Débito o retiro",
  credit: "Crédito o depósito",
  sign: "Tipo (débito o crédito)",
  reference: "Documento",
  balance: "Saldo",
};
export type Column = keyof typeof columns;
export type Layout = Partial<Record<Column, number>>;
// The order matters. "Valor débito" must not be taken as a plain amount.
const hints: [Column, RegExp][] = [
  ["day", /fecha|date|\bdia\b/],
  ["balance", /saldo|balance/],
  ["debit", /debito|debe\b|retiro|egreso|cargo|salida|withdraw|debit/],
  ["credit", /credito|haber|deposito|ingreso|abono|entrada|credit/],
  ["amount", /monto|importe|valor|amount|cantidad/],
  ["sign", /tipo|signo|type|naturaleza|\bd\/c\b|\bc\/d\b/],
  ["title", /concepto|descrip|detalle|transaccion|movimiento|glosa|comercio/],
  ["reference", /documento|referencia|comprobante|numero|\bnro\b|\bref\b/],
];
export function layoutOf(header: string[]): Layout {
  const map: Layout = {};
  const used = new Set<number>();
  for (const [key, hint] of hints) {
    const i = header.findIndex(
      (h, n) =>
        !used.has(n) &&
        hint.test(fold(h)) &&
        // "Fecha valor" is a date, not an amount.
        (key === "day" || !/fecha|date/.test(fold(h))),
    );
    if (i < 0) continue;
    map[key] = i;
    used.add(i);
  }
  // A single column named "Débito/Crédito" says the direction, not an amount.
  if (
    map.amount !== undefined &&
    (map.debit === undefined) !== (map.credit === undefined)
  ) {
    map.sign ??= map.debit ?? map.credit;
    delete map.debit;
    delete map.credit;
  }
  return map;
}
const complete = (m: Layout) =>
  m.day !== undefined &&
  (m.amount !== undefined || m.debit !== undefined || m.credit !== undefined);

// Banks export with accents in Windows-1252 as often as in UTF-8.
export function decode(bytes: Uint8Array) {
  const zip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  const excel = bytes[0] === 0xd0 && bytes[1] === 0xcf;
  if (zip || excel)
    throw Error(
      "Es un archivo de Excel. Ábrelo y usa Guardar como, CSV UTF-8.",
    );
  if (bytes[0] === 0xff && bytes[1] === 0xfe)
    return new TextDecoder("utf-16le").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}
export type Sheet = { header: string[]; rows: string[][]; first: number };
// The titles may come after several lines with the name of the holder and the account.
export function openSheet(text: string): Sheet | null {
  const read = separators.map((s) => parseCsv(text, s));
  const score = (rows: string[][]) => rows.filter((r) => r.length > 2).length;
  for (const rows of [...read].sort((a, b) => score(b) - score(a))) {
    const i = rows.slice(0, 40).findIndex((r) => complete(layoutOf(r)));
    if (i >= 0)
      return { header: rows[i], rows: rows.slice(i + 1), first: i + 2 };
  }
  const rows = read.reduce((a, b) => (score(b) > score(a) ? b : a));
  return rows.length > 1
    ? { header: rows[0], rows: rows.slice(1), first: 2 }
    : null;
}

const months = "ene feb mar abr may jun jul ago sep oct nov dic".split(" ");
const english = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
export function readDay(raw: string, monthFirst: boolean): string | null {
  const text = fold(raw).trim();
  let y: number, m: number, d: number;
  let match = /^(\d{4})[-/.]?(\d{2})[-/.]?(\d{2})(?!\d)/.exec(text);
  if (match) [y, m, d] = match.slice(1).map(Number);
  else {
    match = /^(\d{1,2})[-/. ]([a-z]{3,}|\d{1,2})[-/. ](\d{4}|\d{2})(?!\d)/.exec(
      text,
    );
    if (!match) return null;
    const [, a, b, c] = match;
    y = Number(c) + (c.length === 2 ? 2000 : 0);
    if (/^\d/.test(b))
      [d, m] = monthFirst ? [Number(b), Number(a)] : [Number(a), Number(b)];
    else {
      const name = b.slice(0, 3);
      d = Number(a);
      m = Math.max(months.indexOf(name), english.indexOf(name)) + 1;
    }
  }
  const date = new Date(Date.UTC(y, m - 1, d));
  if (y < 2000 || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d)
    return null;
  return date.toISOString().slice(0, 10);
}
export const looksMonthFirst = (values: string[]) => {
  const parts = values
    .map((v) => /^\s*(\d{1,2})[-/.](\d{1,2})[-/.]\d/.exec(v))
    .filter((p) => p !== null);
  return (
    parts.some((p) => Number(p[2]) > 12) &&
    !parts.some((p) => Number(p[1]) > 12)
  );
};
// One convention applies to the whole file, so an isolated "1.234" is not guessed on its own.
export function decimalOf(values: string[]): "," | "." {
  const ends = (c: string) =>
    values.filter((v) => new RegExp("\\" + c + "\\d{1,2}\\D*$").test(v)).length;
  if (ends(",") !== ends(".")) return ends(",") > ends(".") ? "," : ".";
  return values.some((v) => /\.\d{3}\D*$/.test(v)) &&
    !values.some((v) => /,\d{3}\D*$/.test(v))
    ? ","
    : ".";
}
export function readCents(raw: string, decimal: "," | "."): number | null {
  const negative = /^\s*[($\sUSD]*[-−]|\(.*\)|[-−]\s*$/i.test(raw);
  const [whole, part = "", ...rest] = raw
    .replace(decimal === "," ? /\./g : /,/g, "")
    .replace(/[^\d.,]/g, "")
    .split(decimal);
  if (!(whole + part) || rest.length) return null;
  const cents =
    Number(whole || 0) * 100 + Math.round(Number("0." + (part || "0")) * 100);
  return negative ? -cents : cents;
}

// The same movement keeps its key although the bank changes the receipt number.
export const keyOf = (title: string) =>
  fold(title)
    .replace(/[^a-z ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const known: [string, RegExp][] = [
  ["Sueldo", /nomina|sueldo|rol de pagos?|remuneracion/],
  [
    "Comida",
    /supermaxi|megamaxi|\btia\b|\baki\b|comisariato|santa maria|\bkfc\b|restaurant|panaderia|pizza|pedidosya|rappi/,
  ],
  [
    "Transporte",
    /\buber\b|cabify|indrive|\bdidi\b|gasolin|primax|petroecuador|terpel|taxi|peaje|parqueadero/,
  ],
  [
    "Servicios",
    /\bcnt\b|\bclaro\b|movistar|\btuenti\b|netlife|xtrim|cnel|interagua|empresa electrica|agua potable|internet/,
  ],
  ["Salud", /farmacia|fybeca|sana sana|pharmacys|hospital|clinica|laboratorio/],
  ["Educación", /udemy|coursera|platzi|universidad|colegio|libreria/],
  [
    "Ocio",
    /netflix|spotify|disney|\bcine|supercines|cinemark|steam|playstation/,
  ],
];
// Your own history decides first. Known shops only help at the beginning.
export function classifier(data: Data) {
  const exact = new Map<string, string>(),
    votes = new Map<string, string | null>();
  const valid = new Map(data.categories.map((c) => [c.id, c]));
  for (const m of [...data.movements].sort((a, b) =>
    a.day.localeCompare(b.day),
  )) {
    if (!m.category || !valid.has(m.category)) continue;
    const key = keyOf(m.title);
    exact.set(m.kind + key, m.category);
    for (const word of key.split(" "))
      if (word.length > 4) {
        const id = m.kind + word;
        votes.set(
          id,
          votes.has(id) && votes.get(id) !== m.category ? null : m.category,
        );
      }
  }
  return (kind: "expense" | "income", title: string): string => {
    const key = keyOf(title);
    const seen = exact.get(kind + key);
    if (seen) return seen;
    const words = new Set(
      key
        .split(" ")
        .map((w) => votes.get(kind + w))
        .filter((c) => !!c),
    );
    if (words.size === 1) return Array.from(words)[0]!;
    const name = known.find(([, shop]) => shop.test(key))?.[0];
    return (
      data.categories.find((c) => c.kind === kind && c.title === name)?.id ?? ""
    );
  };
}

export type Line = {
  line: number;
  title: string;
  problem?: string;
  day: string;
  // Effect on the account, positive when money comes in.
  cents: number;
  reference: string;
  balance: number | null;
  match?: string;
  plan?: { id: string; occurrence: string; title: string };
  category: string;
};
// Identities made from the content use version 8, which marks them as coming from a statement.
export const fromStatement = (m: { id: string }) => m.id[14] === "8";
const touches = (m: Movement, account: string) =>
  m.account === account || m.target === account;
const effect = (m: Movement, account: string) =>
  m.kind === "income" || (m.kind === "transfer" && m.target === account)
    ? m.cents
    : -m.cents;
const window = 4;
export type Reading = { monthFirst: boolean; positiveIsExpense: boolean };
export function readStatement(
  sheet: Sheet,
  map: Layout,
  { monthFirst, positiveIsExpense }: Reading,
  account: Account,
  data: Data,
): Line[] {
  const cell = (row: string[], c: Column) =>
    map[c] === undefined ? "" : (row[map[c]!] ?? "").trim();
  const decimal = decimalOf(
    sheet.rows.flatMap((r) =>
      (["amount", "debit", "credit", "balance"] as const)
        .map((c) => cell(r, c))
        .filter(Boolean),
    ),
  );
  const suggest = classifier(data);
  const lines = sheet.rows.map((row, i): Line => {
    const reference = cell(row, "reference").slice(0, 200);
    const title =
      cell(row, "title").replace(/\s+/g, " ").slice(0, 240) ||
      reference ||
      "Movimiento del banco";
    const line: Line = {
      line: sheet.first + i,
      title,
      reference,
      day: "",
      cents: 0,
      balance: readCents(cell(row, "balance"), decimal),
      category: "",
    };
    const day = readDay(cell(row, "day"), monthFirst);
    if (!day) return { ...line, problem: "La fecha no es válida" };
    let cents: number | null;
    if (map.amount !== undefined) {
      cents = readCents(cell(row, "amount"), decimal);
      const sign = fold(cell(row, "sign"));
      if (cents === null) return { ...line, problem: "Falta el importe" };
      if (
        /^(d|nd\b|cargo|compra|egreso|retiro|salida|pago|[-−])/.test(sign) &&
        !sign.startsWith("dep")
      )
        cents = -Math.abs(cents);
      else if (/^(c|nc\b|abono|ingreso|dep|entrada|haber|\+)/.test(sign))
        cents = Math.abs(cents);
      else if (positiveIsExpense) cents = -cents;
    } else {
      const out = Math.abs(readCents(cell(row, "debit"), decimal) ?? 0),
        into = Math.abs(readCents(cell(row, "credit"), decimal) ?? 0);
      cents = into - out;
    }
    if (!cents) return { ...line, problem: "El importe está vacío o es cero" };
    if (Math.abs(cents) > 2147483647)
      return { ...line, problem: "El importe es demasiado grande" };
    return {
      ...line,
      day,
      cents,
      category: suggest(cents > 0 ? "income" : "expense", title),
    };
  });
  reconcile(lines, account.id, data);
  return lines;
}
// Each recorded movement can explain one line only. The same day is matched before nearby days.
function reconcile(lines: Line[], account: string, data: Data) {
  const free = new Map<number, Movement[]>();
  for (const m of data.movements)
    if (touches(m, account)) {
      const cents = effect(m, account);
      free.set(cents, [...(free.get(cents) ?? []), m]);
    }
  const good = lines.filter((l) => !l.problem);
  for (let gap = 0; gap <= window; gap++)
    for (const l of good) {
      if (l.match) continue;
      const list = free.get(l.cents) ?? [];
      const i = list.findIndex(
        (m) =>
          Math.abs(daysBetween(m.day, l.day)) === gap &&
          // The bank does not move the date of what it already reported.
          (gap === 0 || !fromStatement(m)),
      );
      if (i >= 0) l.match = list.splice(i, 1)[0].title;
    }
  for (const plan of data.plans) {
    if (plan.account !== account || plan.kind === "transfer") continue;
    const last = good.reduce((d, l) => (l.day > d ? l.day : d), "");
    if (!last) continue;
    const name = keyOf(plan.title);
    for (const occurrence of pendingDates(plan, addDays(last, window))) {
      const line = good
        .filter(
          (l) =>
            !l.match &&
            !l.plan &&
            l.cents > 0 === (plan.kind === "income") &&
            Math.abs(daysBetween(occurrence, l.day)) <= window &&
            (Math.abs(l.cents) === plan.cents ||
              (!plan.auto && !!name && keyOf(l.title).includes(name))),
        )
        .sort(
          (a, b) =>
            Math.abs(daysBetween(occurrence, a.day)) -
            Math.abs(daysBetween(occurrence, b.day)),
        )[0];
      if (!line) continue;
      line.plan = { id: plan.id, occurrence, title: plan.title };
      line.category = plan.category ?? line.category;
    }
  }
}

// A choice is a category, "to:<account>" for a transfer, or empty.
export async function toMovements(
  lines: { line: Line; choice: string }[],
  account: Account,
  existing: Movement[],
) {
  const used = new Set(existing.map((m) => m.id));
  const result = [];
  for (const { line, choice } of lines) {
    const content = [
      account.id,
      line.day,
      line.cents,
      line.title,
      line.reference,
    ].join("|");
    // Two equal purchases on one day are two movements.
    let id = "";
    for (let n = 0; !id || used.has(id); n++)
      id = await identity(content + "|" + n);
    used.add(id);
    const other = choice.startsWith("to:") ? choice.slice(3) : null;
    const into = line.cents > 0;
    result.push({
      id,
      title: line.title,
      day: line.day,
      cents: Math.abs(line.cents),
      kind: other ? "transfer" : into ? "income" : "expense",
      account: other && into ? other : account.id,
      target: other ? (into ? account.id : other) : null,
      category: other ? null : choice || null,
      project: null,
      detail: line.reference ? "Documento " + line.reference : "",
      ...(line.plan && !other
        ? { plan: line.plan.id, occurrence: line.plan.occurrence }
        : {}),
    });
  }
  return result;
}
async function identity(content: string) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(content),
  );
  const h = Array.from(new Uint8Array(hash), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

// What the account would show after importing, next to what the bank says.
export function outcome(
  lines: Line[],
  chosen: Line[],
  account: Account,
  data: Data,
  today: string,
) {
  const good = lines.filter((l) => !l.problem);
  const moved = (until: string) =>
    chosen.reduce((n, l) => n + (l.day <= until ? l.cents : 0), 0);
  const now = balances(data, today).get(account.id) ?? 0;
  const debt = account.kind === "card" || account.kind === "loan";
  const descending = good.length > 1 && good[0].day > good[good.length - 1].day;
  const last = descending ? good[0] : good[good.length - 1];
  const bank = debt ? null : (last?.balance ?? null);
  const after =
    bank === null
      ? now + moved(today)
      : (balances(data, last.day).get(account.id) ?? 0) + moved(last.day);
  // Without a bank balance, the reference is the amount the account shows today.
  const expected = bank ?? now;
  return { now, bank, day: last?.day ?? today, after, gap: expected - after };
}
