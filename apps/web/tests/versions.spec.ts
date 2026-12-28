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
  await modal.getByText("Restaurar versión 1").click();
  await modal.getByText("Confirmar restauración").click();
  await expect(p.getByText("Inicio del proyecto")).toBeVisible();
  await p.getByText("Historial", { exact: true }).click();
  await expect(modal.getByText("Versión 3 · Actual")).toBeVisible();
  await expect(modal.getByText("Restaurada desde v1")).toBeVisible();
  await modal.getByLabel("Cerrar historial").click();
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
});
