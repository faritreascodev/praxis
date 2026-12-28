import { test, expect, type Page } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import type { Data } from "../app/model";

async function enter(p: Page, email: string) {
  p.setDefaultTimeout(9000);
  await p.goto("/");
  await p.getByLabel("Correo electrónico").fill(email);
  await p.getByLabel("Contraseña").fill(process.env.TEST_PASSWORD!);
  await p.getByLabel(/Mantener la sesión/).check();
  await p.getByText("Entrar", { exact: true }).click();
  await expect(p.getByRole("heading", { name: "Mi día" })).toBeVisible();
}
const read = async (p: Page) =>
  (await (await p.request.get("/api/v1/workspace")).json()) as Data;

test("deudas en cuotas, abonos, deshacer y botones al alcance", async ({
  page: p,
}) => {
  test.setTimeout(90000);
  await enter(p, "debts@example.org");
  const dialog = p.getByRole("dialog");
  // Debts can be written down before the accounts exist.
  await p.keyboard.press("d");
  await dialog.getByLabel("Concepto").fill("Laptop");
  await dialog.getByLabel("A quién le debo").fill("Almacén");
  await dialog.getByLabel(/Cuánto falta por pagar/).fill("100");
  await dialog.getByText("En cuotas").click();
  await dialog.getByLabel("Cuántas cuotas faltan").fill("3");
  await dialog.getByLabel("Próxima cuota").fill("2026-01-31");
  await expect(dialog.getByText(/3 cuotas de \$33,34/)).toBeVisible();
  await dialog.getByRole("button", { name: "Guardar" }).click();
  await expect(dialog).toHaveCount(0);
  const card = p.locator(".debt").filter({ hasText: "Laptop" });
  await expect(card).toContainText("venció el 31 ene 2026");
  await expect(
    card.getByRole("button", { name: /Marcar cuota 1/ }),
  ).toBeDisabled();
  await p.getByRole("button", { name: "Añadir mis cuentas" }).click();
  await p.getByLabel("Saldo en el banco").fill("200");
  await p.getByRole("button", { name: "Empezar" }).click();
  await expect(p.locator(".stats > div").first()).toContainText("200,00");
  await p.keyboard.press("a");
  await expect(dialog.getByLabel("Se paga con").locator("option")).toHaveText([
    "Banco",
    "Efectivo",
  ]);
  await dialog.getByLabel("Cerrar").click();
  await p.getByRole("button", { name: "Pagar deuda" }).click();

  await card.getByRole("button", { name: /Marcar cuota 1/ }).click();
  await expect(card).toContainText("1 de 3 cuotas");
  await expect(card).toContainText("$66,66");
  await card.getByText("Todas las cuotas").click();
  const third = card.getByRole("checkbox", {
    name: "Cuota 3 de Laptop pagada",
  });
  await third.click();
  await expect(third).toBeChecked();
  await third.click();
  await expect(third).not.toBeChecked();
  await expect(p.getByText(/está en la papelera/)).toBeVisible();
  // A free payment also reduces what is left.
  await card.getByRole("button", { name: "Anotar abono de Laptop" }).click();
  await dialog.getByLabel("Importe en USD").fill("40");
  await dialog.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(card).toContainText("$26,66");
  await card.getByRole("button", { name: /Marcar cuota 2/ }).click();
  await p.getByText(/Saldadas y archivadas · 1/).click();
  await expect(card).toContainText("3 de 3 cuotas");
  const data = await read(p);
  expect(data.movements.reduce((n, m) => n + m.cents, 0)).toBe(10000);

  await p.keyboard.press("d");
  await dialog.getByText("Me deben").click();
  await dialog.getByLabel("Concepto").fill("Préstamo a Ana");
  await dialog.getByLabel(/Cuánto falta por pagar/).fill("30");
  await dialog.getByRole("button", { name: "Guardar" }).click();
  await p.getByRole("button", { name: "Me pagó todo: Préstamo a Ana" }).click();
  await dialog.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(p.getByText(/Saldadas y archivadas · 2/)).toBeVisible();
  await p.keyboard.press("6");
  await p
    .getByRole("group", { name: "Secciones de dinero" })
    .getByRole("button", { name: "Resumen" })
    .click();
  await expect(p.locator(".stats > div").first()).toContainText("130,00");

  // On a phone the actions stay at the bottom, within reach.
  await p.setViewportSize({ width: 390, height: 780 });
  const dock = p.getByRole("navigation", { name: "Accesos rápidos" });
  await dock.getByRole("button", { name: "Más" }).click();
  await p.getByRole("button", { name: "Datos y ajustes" }).click();
  await expect(p.getByText("Este dispositivo")).toBeVisible();
  await dock.getByRole("button", { name: "Dinero" }).click();
  await p
    .getByRole("group", { name: "Secciones de dinero" })
    .getByRole("button", { name: "Deudas" })
    .click();
  for (const dark of [false, true]) {
    if (dark) {
      await dock.getByRole("button", { name: "Más" }).click();
      await p.getByText("Tema oscuro").click();
      await dock.getByRole("button", { name: "Más" }).click();
    }
    for (const where of ["deudas", "crear", "formulario"]) {
      if (where === "crear")
        await dock.getByRole("button", { name: "Crear" }).click();
      if (where === "formulario") {
        await dialog.getByLabel("Cerrar").click();
        await p.getByRole("button", { name: "Debo dinero" }).click();
      }
      await p.waitForTimeout(250);
      const { violations } = await new AxeBuilder({ page: p })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect
        .soft(
          violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
          where,
        )
        .toEqual([]);
      expect(
        await p.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(390);
    }
    await dialog.getByLabel("Cerrar").click();
  }
});

test("dos dispositivos ven los cambios al momento y no pisan sus datos", async ({
  browser,
}) => {
  test.setTimeout(90000);
  const [pc, phone] = await Promise.all(
    [
      { width: 1280, height: 800 },
      { width: 390, height: 780 },
    ].map(async (viewport) => {
      const page = await (await browser.newContext({ viewport })).newPage();
      await enter(page, "sync@example.org");
      return page;
    }),
  );
  const add = async (p: Page, title: string) => {
    await p.getByLabel("Agregar tarea").fill(title);
    await p.getByLabel("Agregar tarea").press("Enter");
  };
  await add(pc, "Desde el computador");
  await expect(phone.getByText("Desde el computador")).toBeVisible();
  await add(phone, "Desde el móvil");
  await expect(pc.getByText("Desde el móvil")).toBeVisible();

  // Both open the same task. The second save is refused instead of erasing the first.
  const dialog = (p: Page) => p.getByRole("dialog");
  for (const p of [pc, phone]) await p.getByText("Desde el computador").click();
  await dialog(pc).getByLabel("Título").fill("Título del computador");
  await dialog(pc)
    .getByRole("button", { name: "Guardar", exact: true })
    .click();
  await expect(
    phone.locator("article").getByText("Título del computador"),
  ).toBeVisible();
  await dialog(phone).getByLabel("Título").fill("Título del móvil");
  await dialog(phone)
    .getByRole("button", { name: "Guardar", exact: true })
    .click();
  await expect(
    dialog(phone).getByText(/cambió en otro dispositivo/),
  ).toBeVisible();
  expect((await read(pc)).tasks.map((t) => t.title).sort()).toEqual([
    "Desde el móvil",
    "Título del computador",
  ]);

  // A lost phone is signed out from the computer.
  await pc.keyboard.press(",");
  await pc.getByRole("button", { name: /Cerrar sesión en/ }).click();
  await expect(
    pc.getByText("Sesión cerrada en ese dispositivo."),
  ).toBeVisible();
  await expect(
    phone.getByRole("heading", { name: "Iniciar sesión" }),
  ).toBeVisible({ timeout: 25000 });
});
