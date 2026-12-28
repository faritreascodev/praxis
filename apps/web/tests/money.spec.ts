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
  await p.getByLabel("Filtrar movimientos").fill("merc");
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
  expect(data.movements).toHaveLength(5);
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
    ]) {
      if (name === "formulario") await p.keyboard.press("a");
      else await tab(name);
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
