import { test, expect, type Page } from "@playwright/test";
import type { Data } from "../app/model";
test("la misma cuota marcada en dos equipos, uno sin red, se paga una vez", async ({
  browser,
  browserName,
}) => {
  const open = async () => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto("/");
    await page
      .getByLabel("Correo electrónico")
      .fill("debts-" + browserName + "@example.org");
    await page.getByLabel("Contraseña").fill(process.env.TEST_PASSWORD!);
    await page.getByText("Entrar", { exact: true }).click();
    await expect(page.getByLabel("Agregar tarea")).toBeVisible();
    return { context, page };
  };
  const read = async (p: Page) =>
    (await (await p.request.get("/api/v1/workspace")).json()) as Data;
  const pay = (p: Page, n: number) =>
    p.getByRole("button", { name: `Marcar cuota ${n} de Moto como pagada` });
  const a = await open();
  const headers = {
    Origin: "http://localhost:" + (process.env.WEB_PORT || "3100"),
  };
  const make = async (data: object) => {
    const r = await a.page.request.post("/api/v1/accounts", { headers, data });
    expect(r.ok()).toBeTruthy();
  };
  await make({ title: "Banco", kind: "bank", opening: 50000 });
  await make({
    title: "Moto",
    kind: "loan",
    opening: 30000,
    installments: 3,
    repeat: "monthly",
    due: "2027-01-31",
  });
  const b = await open();
  const sync = (p: Page) => p.getByRole("button", { name: /Sincronización ·/ });
  for (const { page } of [a, b]) {
    await sync(page).click();
    await page
      .getByRole("dialog")
      .getByText("Activar sin conexión")
      .click({ timeout: 12000 });
    await expect(page.getByText("Eliminar copia local")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.keyboard.press("6");
    await page.getByRole("button", { name: "Pagar deuda" }).click();
    await expect(pay(page, 1)).toBeEnabled();
  }
  await a.context.setOffline(true);
  await pay(a.page, 1).click();
  await expect(pay(a.page, 2)).toBeVisible();
  await pay(b.page, 1).click();
  await expect(pay(b.page, 2)).toBeEnabled();
  await a.context.setOffline(false);
  // The intention was the same, so there is nothing to ask.
  await expect(sync(a.page)).toHaveAccessibleName(/Al día/, { timeout: 15000 });
  const data = await read(a.page);
  expect(data.movements.map((m) => [m.installment, m.cents])).toEqual([
    [1, 10000],
  ]);
  await pay(b.page, 2).click();
  await expect(pay(a.page, 3)).toBeVisible({ timeout: 10000 });
  await a.context.close();
  await b.context.close();
});
