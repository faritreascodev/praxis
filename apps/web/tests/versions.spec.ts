import { test, expect } from "@playwright/test";
test("autoguardado, recuperación y dos pestañas", async ({
  page: p,
  context,
}, info) => {
  test.setTimeout(90000);
  p.setDefaultTimeout(12000);
  await p.goto("/");
  await p.getByLabel("Correo electrónico").fill("versions@example.org");
  await p.getByLabel("Contraseña").fill(process.env.TEST_PASSWORD!);
  await p.getByText("Entrar", { exact: true }).click();
  await expect(p.getByRole("heading", { name: "Mi día" })).toBeVisible();
  const modal = p.getByRole("dialog");
  const content = modal.getByLabel("Contenido", { exact: true });
  let refreshes = 0;
  p.on("request", (r) => {
    if (r.url().endsWith("/workspace")) refreshes++;
  });
  await p.keyboard.press("n");
  await modal.getByLabel("Título").fill("Bitácora");
  await content.fill("Inicio del proyecto");
  await expect(modal.getByRole("status")).toHaveText("Guardado · Versión 1");
  await p.route(
    "**/api/v1/notes/*",
    async (route) => {
      await route.fetch();
      await route.abort();
    },
    { times: 1 },
  );
  await content.fill("Segunda etapa");
  await modal.getByText("Reintentar").click();
  await expect(modal.getByRole("status")).toHaveText("Guardado · Versión 2");
  await content.fill("Cambio pasajero");
  await content.fill("Segunda etapa");
  await expect(modal.getByRole("status")).toHaveText("Guardado · Versión 2");
  expect(refreshes).toBe(0);
  await modal.getByText("Listo").click();
  await expect(p.getByText("Segunda etapa")).toBeVisible();
  await p.getByText("Historial", { exact: true }).click();
  await modal.getByRole("button", { name: /Versión 1/ }).click();
  await expect(modal.getByText("Inicio del proyecto")).toBeVisible();
  await p.screenshot({ path: info.outputPath("versions.png") });
  await p.setViewportSize({ width: 390, height: 844 });
  expect(
    await modal.evaluate((e) => e.scrollWidth - e.clientWidth),
  ).toBeLessThanOrEqual(1);
  await modal.getByText("Restaurar versión 1").click();
  await modal.getByText("Confirmar restauración").click();
  await expect(p.getByText("Inicio del proyecto")).toBeVisible();
  await p.getByText("Historial", { exact: true }).click();
  await expect(modal.getByText("Versión 3 · Actual")).toBeVisible();
  await expect(modal.getByText("Restaurada desde v1")).toBeVisible();
  await modal.getByLabel("Cerrar historial").click();
  await p.setViewportSize({ width: 1280, height: 800 });
  const second = await context.newPage();
  await second.goto("/");
  await second.getByRole("button", { name: "Notas", exact: true }).click();
  await second.getByText("Editar", { exact: true }).click();
  await p.getByText("Editar", { exact: true }).click();
  await content.fill("Original protegido");
  await expect(modal.getByRole("status")).toHaveText("Guardado · Versión 4");
  await second
    .getByLabel("Contenido", { exact: true })
    .fill("Texto alternativo");
  await second.getByText("Guardar como copia", { exact: true }).click();
  await expect(
    second.getByRole("heading", { name: "Bitácora (copia)" }),
  ).toBeVisible();
  await second.reload();
  await second.getByRole("button", { name: "Notas", exact: true }).click();
  await second
    .locator(".catalog button")
    .filter({ hasText: /BitácoraPersonal/ })
    .click();
  await expect(second.getByText("Original protegido")).toBeVisible();
  const race = second.getByLabel("Contenido", { exact: true });
  await second.getByText("Editar", { exact: true }).click();
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await second.route(
    "**/api/v1/notes/*",
    async (route) => {
      const response = await route.fetch();
      await pending;
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  const started = second.waitForRequest(
    (r) => r.method() === "PUT" && r.url().includes("/api/v1/notes/"),
  );
  await race.fill("Primera edición");
  await started;
  await race.fill("Última edición");
  release();
  await expect(second.getByRole("dialog").getByRole("status")).toHaveText(
    "Guardado · Versión 6",
    { timeout: 10000 },
  );
  await second.getByText("Listo").click();
  await expect(
    second.getByText("Última edición", { exact: true }),
  ).toBeVisible();
});
