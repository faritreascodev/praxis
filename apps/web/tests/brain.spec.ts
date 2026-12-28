import { test, expect } from "@playwright/test";
test("bloques, búsqueda y relaciones persistentes", async ({
  page: p,
}, info) => {
  test.setTimeout(90000);
  p.setDefaultTimeout(12000);
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("/");
  await p.getByLabel("Correo electrónico").fill("brain@example.org");
  await p.getByLabel("Contraseña").fill(process.env.TEST_PASSWORD!);
  await p.getByText("Entrar", { exact: true }).click();
  await expect(p.getByRole("heading", { name: "Mi día" })).toBeVisible();
  const modal = p.getByRole("dialog");
  async function save(title: string) {
    await modal.getByLabel("Título").fill(title);
    await expect(modal.getByLabel("Título")).toHaveValue(title);
    const saved = p.waitForResponse(
      (r) =>
        r.request().method() === "POST" &&
        /api\/v1\/(notes|events)$/.test(r.url()),
    );
    await modal.getByRole("button", { name: "Guardar", exact: true }).click();
    expect((await saved).status()).toBe(201);
    await expect(modal).toHaveCount(0);
    await expect(p.locator("[aria-busy=true]")).toHaveCount(0);
  }
  await p.keyboard.press("e");
  await save("Defensa técnica");
  await p.keyboard.press("n");
  await modal
    .getByLabel("Contenido", { exact: true })
    .fill("Capa de dominio #modelado");
  await modal.getByText("Añadir bloque").click();
  await modal.getByLabel("Contenido 2").fill("/");
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Enter");
  await expect(modal.getByLabel("Tipo de bloque 2")).toHaveValue("heading");
  await modal.getByLabel("Contenido 2").fill("Decisiones");
  await modal.getByLabel("Subir bloque 2").click();
  await save("Diseño de sistemas");
  await expect(p.getByRole("heading", { name: "Decisiones" })).toBeVisible();
  await p.getByText("Editar", { exact: true }).click();
  await expect(modal.getByLabel("Tipo de bloque 1")).toHaveValue("heading");
  await modal.getByLabel("Eliminar bloque 2").click();
  await p.keyboard.press("Escape");
  await modal.getByText("Seguir editando").click();
  await modal.getByText("Deshacer").click();
  await modal.getByLabel("Contenido 2").press("Control+s");
  await expect(modal).toHaveCount(0);
  await expect(p.locator("[aria-busy=true]")).toHaveCount(0);
  await p.keyboard.press("b");
  await p.getByLabel("Consulta").fill("dominio");
  await p
    .getByRole("combobox", { name: "Tipo", exact: true })
    .selectOption("notes");
  await p.getByRole("combobox", { name: "Cuaderno" }).selectOption("Personal");
  await p.getByLabel("Ubicar Diseño de sistemas en el grafo").click();
  await expect(p.locator(".canvas canvas").first()).toBeVisible();
  await p.getByText("Conectar", { exact: true }).click();
  await p
    .getByRole("combobox", { name: "Destino" })
    .selectOption({ label: "Evento · Defensa técnica" });
  await p.getByLabel("Relación").fill("Material de apoyo");
  await p.getByText("Vincular", { exact: true }).click();
  await expect(p.getByText(/Material de apoyo/)).toBeVisible();
  await p.reload();
  await expect(p.getByRole("heading", { name: "Mi día" })).toBeVisible();
  await p.keyboard.press("g");
  await expect(p.getByText(/Material de apoyo/)).toBeVisible();
  await p.getByLabel("Acercar").click();
  await p.getByLabel("Ajustar vista").click();
  await p.getByText("Solo vecinos").click();
  await p.screenshot({ path: info.outputPath("graph.png") });
  await p.locator(".related button").first().click();
  await expect(
    p.getByRole("heading", { name: "Defensa técnica" }),
  ).toBeVisible();
  await p.setViewportSize({ width: 390, height: 844 });
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  p.once("dialog", (d) => d.accept());
  await p.getByLabel("Desvincular Diseño de sistemas").click();
  await expect(p.getByText(/Material de apoyo/)).toHaveCount(0);
  expect(errors).toEqual([]);
});
