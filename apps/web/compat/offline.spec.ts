import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import type { Data } from "../app/model";
test("recarga sin red, conserva ambas versiones y sincroniza", async ({
  page,
  context,
  browserName,
}) => {
  const audit = async () => {
    await page
      .getByRole("dialog")
      .evaluate((el) =>
        Promise.all(el.getAnimations().map((a) => a.finished)).then(() => true),
      );
    const report = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect
      .soft(
        report.violations.map((v) => [
          v.id,
          v.nodes.map((n) => n.target).slice(0, 3),
        ]),
      )
      .toEqual([]);
  };
  await page.goto("/");
  await page
    .getByLabel("Correo electrónico")
    .fill(browserName + "@example.org");
  await page.getByLabel("Contraseña").fill(process.env.TEST_PASSWORD!);
  await page.getByText("Entrar", { exact: true }).click();
  const add = page.getByLabel("Agregar tarea");
  await add.fill("Inicial");
  await add.press("Enter");
  await expect(page.getByText("Inicial")).toBeVisible();
  const sync = page.getByRole("button", { name: /Sincronización ·/ });
  const modal = page.getByRole("dialog");
  await sync.click();
  await modal.getByText("Activar sin conexión").click({ timeout: 12000 });
  await expect(modal.getByText("Eliminar copia local")).toBeVisible();
  await audit();
  await page.keyboard.press("Escape");
  await expect(sync).toBeFocused();
  const space = async () =>
    (await (await page.request.get("/api/v1/workspace")).json()) as Data;
  const task = (await space()).tasks.find((t) => t.title === "Inicial")!;
  const remote = await page.request.put("/api/v1/tasks/" + task.id, {
    headers: { Origin: "http://localhost:" + (process.env.WEB_PORT || "3100") },
    data: {
      title: "Remota",
      day: task.day,
      state: task.state,
      priority: 0,
      project: null,
      note: null,
    },
  });
  expect(remote.ok(), await remote.text()).toBeTruthy();
  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByText("Inicial").click({ timeout: 7000 });
  await modal.getByLabel("Título").fill("Local");
  await modal.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.getByText("Local", { exact: true })).toBeVisible();
  await page.keyboard.press("n");
  await modal.getByLabel("Título").fill("Sin cobertura");
  await modal.getByLabel("Contenido").fill("Texto local");
  await modal.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(modal).toHaveCount(0);
  await page.keyboard.press("r");
  await page.getByRole("button", { name: "Nuevo hábito" }).click();
  await modal.getByLabel("Título").fill("Leer");
  await modal.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(modal).toHaveCount(0);
  await page.locator(".tick:not([disabled])").last().click();
  await expect(page.getByText("1 de 3 esta semana")).toBeVisible();
  await page.keyboard.press("6");
  await page.getByLabel("Saldo en el banco").fill("50");
  await page.getByRole("button", { name: "Empezar" }).click();
  await expect(page.locator(".stats > div").first()).toContainText("50,00");
  await page.keyboard.press("a");
  await modal.getByLabel("Importe en USD").fill("4.5");
  await modal.getByLabel("Categoría").selectOption({ label: "Transporte" });
  await modal.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(modal).toHaveCount(0);
  await expect(page.locator(".stats > div").first()).toContainText("45,50");
  await page.keyboard.press("1");
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByText("Local", { exact: true })).toBeVisible();
  await context.setOffline(false);
  await expect(sync).toHaveAccessibleName(/Revisar cambios/);
  await sync.click();
  await expect(modal.getByText("Remota")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 780 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await audit();
  await modal.getByText("Guardar como copia").click();
  await expect(sync).toHaveAccessibleName(/Al día/);
  await page.keyboard.press("Escape");
  const result = await space();
  expect(result.tasks.map((t) => t.title).sort()).toEqual([
    "Local (copia)",
    "Remota",
  ]);
  expect(result.movements.map((m) => [m.title, m.cents])).toEqual([
    ["Transporte", 450],
  ]);
  expect(result.accounts).toHaveLength(2);
  expect(result.habits.map((h) => [h.title, h.days.length])).toEqual([
    ["Leer", 1],
  ]);
  expect(result.notes.filter((t) => t.title === "Sin cobertura")).toHaveLength(
    1,
  );
  expect(
    await page.evaluate(async () => {
      for (const k of await caches.keys())
        if (
          (await (await caches.open(k)).keys()).some((r) =>
            r.url.includes("/api/"),
          )
        )
          return false;
      return true;
    }),
  ).toBe(true);
});
