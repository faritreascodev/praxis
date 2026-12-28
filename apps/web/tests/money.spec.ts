import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import type { Data } from "../app/model";
test("sueldo recurrente, gastos, confirmación, presupuesto y ahorro", async ({
  page: p,
}) => {
  test.setTimeout(90000);
  p.setDefaultTimeout(9000);
  await p.goto("/");
  await p.getByLabel("Correo electrónico").fill("money@example.org");
  await p.getByLabel("Contraseña").fill(process.env.TEST_PASSWORD!);
  await p.getByText("Entrar", { exact: true }).click();
  await expect(p.getByRole("heading", { name: "Mi día" })).toBeVisible();
  const dialog = p.getByRole("dialog");
  const idle = () => expect(p.locator("[aria-busy=true]")).toHaveCount(0);
  const save = async () => {
    await dialog.getByRole("button", { name: "Guardar", exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await idle();
  };
  const tab = (name: string) =>
    p
      .getByRole("group", { name: "Secciones de dinero" })
      .getByRole("button", { name })
      .click();
  const today = await p.evaluate(() => {
    const d = new Date();
    return new Date(+d - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);
  });

  // Without accounts, the shortcut leads to the guided start.
  await p.keyboard.press("a");
  await p.getByLabel("Saldo en el banco").fill("200");
  await p.getByLabel("Efectivo que tienes").fill("20.50");
  await p.getByLabel("Sueldo que recibes").fill("600");
  await p.getByLabel("Próximo pago").fill(today);
  await p.getByRole("button", { name: "Empezar" }).click();
  const available = p.locator(".stats > div").first();
  await expect(available).toContainText("820,50");

  await p.keyboard.press("a");
  await dialog.getByLabel("Importe en USD").fill("3.25");
  await dialog.getByLabel("Categoría").selectOption({ label: "Comida" });
  await dialog.getByRole("button", { name: "Guardar y añadir otro" }).click();
  await expect(dialog.getByText("Guardado: Comida")).toBeVisible();
  await dialog.getByLabel("Importe en USD").fill("16.75");
  await dialog.getByLabel("Concepto").fill("Mercado");
  await dialog.getByLabel("Categoría").selectOption({ label: "Comida" });
  await save();
  await expect(available).toContainText("800,50");

  await tab("Presupuesto");
  await p.getByRole("button", { name: "Comida" }).click();
  await dialog.getByLabel("Límite mensual").fill("15");
  await save();
  await expect(p.getByText(/Excedido en/)).toContainText("5,00");

  await tab("Recurrentes");
  await p.getByRole("button", { name: "Recurrente", exact: true }).click();
  await dialog.getByLabel("Importe en USD").fill("30");
  await dialog.getByLabel("Concepto").fill("Luz");
  await dialog.getByLabel("Registrar solo").uncheck();
  await save();
  await p.getByLabel("Importe de Luz").fill("27.40");
  await p.getByRole("button", { name: "Registrar", exact: true }).click();
  await expect(p.getByLabel("Por confirmar")).toHaveCount(0);

  await tab("Cuentas y metas");
  await p.getByRole("button", { name: "Meta de ahorro" }).click();
  await dialog.getByLabel("Nombre").fill("Viaje");
  await dialog.getByLabel("Cuánto quieres reunir").fill("400");
  await save();
  await p
    .locator(".goal")
    .filter({ hasText: "Viaje" })
    .getByRole("button", { name: "Aportar" })
    .click();
  await dialog.getByLabel("Importe en USD").fill("100");
  await save();
  await expect(p.locator(".goal").filter({ hasText: "Viaje" })).toContainText(
    "25 %",
  );
  await p.locator(".goalTitle").filter({ hasText: "Banco" }).click();
  await dialog.getByRole("button", { name: "Eliminar" }).click();
  await expect(dialog.getByText(/Archívala/)).toBeVisible();
  await dialog.getByLabel("Cerrar").click();

  await tab("Movimientos");
  await expect(p.locator(".moneyRow")).toHaveCount(5);
  // The statement brings the market already noted, a known payday and new expenses.
  const [y, m, d] = today.split("-");
  const day = d + "/" + m + "/" + y;
  await p.getByRole("button", { name: "Importar extracto" }).click();
  await dialog.locator("input[type=file]").setInputFiles({
    name: "extracto.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      [
        "Banco de prueba;;;;",
        "Cuenta;000;;;",
        "Fecha;Descripción;Documento;Monto;Saldo",
        day + ";COMPRA MERCADO;11;-16,75;900,00",
        day + ";UBER TRIP 552;12;-4,10;895,90",
        day + ";UBER TRIP 981;13;-2,00;893,90",
        "Total;;;;",
      ].join("\r\n"),
      "latin1",
    ),
  });
  await expect(
    dialog.getByText("Para importar: 2 · Ya anotados: 1 · Filas"),
  ).toBeVisible();
  await expect(dialog.getByLabel(/Clasificar UBER TRIP 552/)).toHaveValue(/.+/);
  await dialog
    .getByLabel(/Clasificar UBER TRIP 552/)
    .selectOption({ label: "Ocio" });
  await expect(
    dialog.getByLabel(/Clasificar UBER TRIP 981/).locator("option:checked"),
  ).toHaveText("Ocio");
  await dialog.getByRole("button", { name: "Importar 2 en Banco" }).click();
  await expect(dialog.getByText(/2 movimientos importados/)).toBeVisible();
  await dialog.getByRole("button", { name: "Listo" }).click();
  await idle();
  await expect(p.locator(".moneyRow")).toHaveCount(7);
  await tab("Cuentas y metas");
  await expect(p.locator(".goal").filter({ hasText: "Banco" })).toContainText(
    "893,90",
  );
  await tab("Movimientos");
  await p.getByLabel("Filtrar movimientos").fill("mercado");
  await expect(p.locator(".moneyRow")).toHaveCount(1);
  await p.locator(".moneyRow").click();
  await dialog.getByRole("button", { name: "Eliminar" }).click();
  await p.getByRole("button", { name: "Deshacer" }).click();
  await expect(p.locator(".moneyRow")).toHaveCount(1);
  await p.reload();
  await expect(p.locator("main h1")).toBeVisible();
  const data = (await (
    await p.request.get("/api/v1/workspace")
  ).json()) as Data;
  expect(data.movements).toHaveLength(7);
  expect(data.movements.filter((m) => m.plan)).toHaveLength(2);

  const problems: unknown[] = [];
  await p.keyboard.press("6");
  for (const dark of [false, true]) {
    if (dark) {
      await p.setViewportSize({ width: 1280, height: 800 });
      await p.getByText("Tema oscuro").click();
    }
    await p.setViewportSize({ width: 390, height: 844 });
    for (const name of [
      "Resumen",
      "Movimientos",
      "Recurrentes",
      "Cuentas y metas",
      "Presupuesto",
      "Libro",
      "formulario",
      "extracto",
    ]) {
      if (name === "formulario") await p.keyboard.press("a");
      else if (name === "extracto") {
        await dialog.getByLabel("Cerrar").click();
        await tab("Movimientos");
        await p.getByRole("button", { name: "Importar extracto" }).click();
        await dialog.locator("input[type=file]").setInputFiles({
          name: "extracto.csv",
          mimeType: "text/csv",
          buffer: Buffer.from(
            "Fecha,Concepto,Valor\n" + today + ",Panadería del barrio,-1.50\n",
          ),
        });
        await expect(dialog.getByText(/Para importar: 1/)).toBeVisible();
      } else await tab(name);
      await p.evaluate(() =>
        Promise.all(document.getAnimations().map((a) => a.finished)),
      );
      const width = await p.evaluate(
        () => document.documentElement.scrollWidth,
      );
      if (width > 390) problems.push([name, width]);
      const report = await new AxeBuilder({ page: p })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      for (const v of report.violations)
        problems.push([
          name,
          dark,
          v.id,
          v.nodes
            .map((n) => n.target + " " + n.failureSummary?.slice(0, 160))
            .slice(0, 2),
        ]);
    }
    await dialog.getByLabel("Cerrar").click();
  }
  expect(problems).toEqual([]);
});
