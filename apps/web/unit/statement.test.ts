import { test } from "node:test";
import assert from "node:assert/strict";
import {
  decimalOf,
  decode,
  fromStatement,
  layoutOf,
  looksMonthFirst,
  openSheet,
  outcome,
  readCents,
  readDay,
  readStatement,
  toMovements,
  type Reading,
} from "../app/statement.ts";
import { complete } from "../app/offline/operations.ts";
import type { Account, Data, Movement } from "../app/model.ts";

const bank = {
  id: "bank",
  title: "Banco",
  kind: "bank",
  opening: 10000,
  state: "active",
} as Account;
const space = (part: object = {}) =>
  complete({
    accounts: [bank],
    categories: [
      { id: "food", kind: "expense", title: "Comida" },
      { id: "move", kind: "expense", title: "Transporte" },
      { id: "pay", kind: "income", title: "Sueldo" },
    ],
    ...part,
  } as unknown as Data);
const move = (m: object) =>
  ({
    id: "11111111-1111-4111-8111-111111111111",
    title: "x",
    kind: "expense",
    day: "2027-01-10",
    cents: 250,
    account: "bank",
    target: null,
    category: null,
    ...m,
  }) as Movement;
const plain: Reading = { monthFirst: false, positiveIsExpense: false };
const read = (text: string, data = space(), how = plain, account = bank) => {
  const sheet = openSheet(text)!;
  return readStatement(sheet, layoutOf(sheet.header), how, account, data);
};

test("amounts in both conventions, signs and formats", () => {
  const cases: [string, "," | ".", number | null][] = [
    ["1.234,56", ",", 123456],
    ["$ 1,234.5", ".", 123450],
    ["(12.30)", ".", -1230],
    ["-0,07", ",", -7],
    ["USD 15", ".", 1500],
    ["19.99-", ".", -1999],
    ["-$3.10", ".", -310],
    ["", ".", null],
    ["n/a", ".", null],
  ];
  for (const [raw, decimal, cents] of cases)
    assert.equal(readCents(raw, decimal), cents, raw);
  assert.equal(decimalOf(["1.234,56", "7"]), ",");
  assert.equal(decimalOf(["1,234.56", "1,000"]), ".");
  assert.equal(decimalOf(["1.500", "20"]), ",");
});
test("dates in the formats used by banks", () => {
  assert.equal(readDay("31/01/2027", false), "2027-01-31");
  assert.equal(readDay("01/31/27", true), "2027-01-31");
  assert.equal(readDay("2027-01-31T10:00:00", false), "2027-01-31");
  assert.equal(readDay("20270131", false), "2027-01-31");
  assert.equal(readDay("05-ene-2027", false), "2027-01-05");
  assert.equal(readDay("5/DIC/2026 08:15", false), "2026-12-05");
  for (const bad of ["31/02/2027", "Total", "", "12/2027"])
    assert.equal(readDay(bad, false), null);
  assert.ok(looksMonthFirst(["01/05/2027", "01/31/2027"]));
  assert.ok(!looksMonthFirst(["01/05/2027", "31/01/2027"]));
});
test("finds the titles after a preamble, with debit and credit apart", () => {
  const lines = read(
    'Titular,Ana\nCuenta,"1,2"\nFecha,Fecha valor,Detalle,Débito,Crédito,Saldo\n05/01/2027,05/01/2027,"SUPERMAXI, NORTE",12.50,,87.50\n06/01/2027,06/01/2027,Nómina enero,,900.00,987.50\nTotales,,,12.50,900.00,\n',
  );
  assert.deepEqual(
    lines.map((l) => [l.line, l.cents, l.category, !!l.problem]),
    [
      [4, -1250, "food", false],
      [5, 90000, "pay", false],
      [6, 0, "", true],
    ],
  );
});
test("the direction may come in its own column or depend on the card", () => {
  const typed = read(
    "Fecha;Concepto;Tipo;Monto\n05/01/2027;Pago luz;D;20,00\n06/01/2027;Depósito;C;30,00\n07/01/2027;Transferencia;DEP;5,00",
  );
  assert.deepEqual(
    typed.map((l) => l.cents),
    [-2000, 3000, 500],
  );
  const card = read(
    "Fecha,Comercio,Valor\n05/01/2027,Tienda,20.00\n06/01/2027,Pago recibido,-20.00",
    space(),
    { monthFirst: false, positiveIsExpense: true },
  );
  assert.deepEqual(
    card.map((l) => l.cents),
    [-2000, 2000],
  );
});
test("recorded movements are matched once, and earlier statements only on their day", async () => {
  const text =
    "Fecha,Concepto,Valor\n11/01/2027,Café,-2.50\n11/01/2027,Café,-2.50\n12/01/2027,Café,-2.50\n";
  const lines = read(text, space({ movements: [move({ title: "Cafecito" })] }));
  assert.deepEqual(
    lines.map((l) => l.match),
    ["Cafecito", undefined, undefined],
  );
  const all = read(text);
  const send = (list: typeof lines, existing: Movement[]) =>
    toMovements(
      list.map((line) => ({ line, choice: line.category })),
      bank,
      existing,
    );
  const rows = (await send(all, [])) as unknown as Movement[];
  assert.equal(new Set(rows.map((r) => r.id)).size, 3);
  assert.ok(rows.every(fromStatement));
  // Reading the same file again finds everything, and a retry repeats the same identities.
  assert.ok(read(text, space({ movements: rows })).every((l) => l.match));
  assert.deepEqual(
    (await send(all, [])).map((r) => r.id),
    rows.map((r) => r.id),
  );
  // A coffee on the next day is another coffee.
  const next = read(
    "Fecha,Concepto,Valor\n13/01/2027,Café,-2.50\n",
    space({ movements: rows }),
  );
  assert.equal(next[0].match, undefined);
  // A third identical purchase that arrives later must not reuse an identity.
  const [extra] = await send([all[0]], rows);
  assert.ok(!rows.some((r) => r.id === extra.id));
});
test("history teaches the category and paydays settle their series", async () => {
  const data = space({
    accounts: [bank, { ...bank, id: "visa", title: "Visa", kind: "card" }],
    movements: [
      move({ title: "FERRETERIA EL TORNILLO 001", category: "food", cents: 1 }),
      move({
        title: "Pago visa",
        kind: "transfer",
        target: "visa",
        cents: 5000,
      }),
    ],
    plans: [
      {
        id: "salary",
        title: "Sueldo",
        kind: "income",
        cents: 90000,
        account: "bank",
        category: "pay",
        day: "2027-01-30",
        repeat: "monthly",
        until: null,
        auto: true,
        state: "active",
        settled: null,
      },
    ],
  });
  const lines = read(
    "Fecha,Concepto,Valor\n29/01/2027,ACREDITACION EMPRESA,900.00\n29/01/2027,Ferreteria el tornillo 774,-3.00\n",
    data,
  );
  assert.equal(lines[0].plan?.occurrence, "2027-01-30");
  assert.equal(lines[0].category, "pay");
  assert.equal(lines[1].category, "food");
  const [salary, moved] = (await toMovements(
    [
      { line: lines[0], choice: "pay" },
      { line: lines[1], choice: "to:visa" },
    ],
    bank,
    [],
  )) as unknown as Movement[];
  assert.equal(salary.plan, "salary");
  assert.deepEqual(
    [moved.kind, moved.account, moved.target, moved.category],
    ["transfer", "bank", "visa", null],
  );
  // The card statement recognises the payment recorded from the bank.
  const card = read(
    "Fecha,Concepto,Valor\n11/01/2027,GRACIAS POR SU PAGO,-50.00\n",
    data,
    { monthFirst: false, positiveIsExpense: true },
    data.accounts[1],
  );
  assert.equal(card[0].match, "Pago visa");
});
test("the balance is compared with the bank or kept as it was", () => {
  const data = space();
  const lines = read(
    "Fecha,Concepto,Valor,Saldo\n12/01/2027,B,-10.00,70.00\n11/01/2027,A,-20.00,80.00\n",
    data,
  );
  // Newest first: the first row holds the final balance.
  assert.deepEqual(outcome(lines, lines, bank, data, "2027-01-20"), {
    now: 10000,
    bank: 7000,
    day: "2027-01-12",
    after: 7000,
    gap: 0,
  });
  const plainLines = read("Fecha,Concepto,Valor\n12/01/2027,B,-10.00\n", data);
  assert.equal(
    outcome(plainLines, plainLines, bank, data, "2027-01-20").gap,
    1000,
  );
});
test("files in other encodings are read and spreadsheets are refused", () => {
  assert.equal(decode(new Uint8Array([0x43, 0x61, 0x66, 0xe9])), "Café");
  assert.equal(decode(new TextEncoder().encode("Débito")), "Débito");
  assert.throws(() => decode(new Uint8Array([0x50, 0x4b, 3, 4])), /Excel/);
});
