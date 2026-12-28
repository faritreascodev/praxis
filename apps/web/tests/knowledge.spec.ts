import { test, expect } from "@playwright/test";
test("notas enlazadas, tarea, calendario y diario", async ({ page: p }) => {
  test.setTimeout(60000);
  p.setDefaultTimeout(8000);
  await p.goto("/");
  await p.getByLabel("Correo electrónico").fill("test@example.org");
  await p.getByLabel("Contraseña").fill(process.env.TEST_PASSWORD!);
  await p.getByText("Entrar", { exact: true }).click();
  await expect(p.getByRole("heading", { name: "Mi día" })).toBeVisible();
  const dialog = p.getByRole("dialog");
  async function save(title: string) {
    await dialog.getByLabel("Título").fill(title);
    await dialog.getByRole("button", { name: "Guardar" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(p.locator("[aria-busy=true]")).toHaveCount(0);
  }
  await p.keyboard.press("n");
  await dialog.getByLabel("Contenido").fill("Consulta #sistemas");
  await save("Memoria");
  await p.keyboard.press("n");
  await dialog.getByText("Vincular notas").click();
  await dialog.getByLabel("Memoria").check();
  await save("Arquitectura");
  await p.keyboard.press("Control+k");
  await dialog.getByRole("textbox").fill("#sistemas");
  await p.keyboard.press("Enter");
  await expect(p.getByText("Menciona esta nota")).toBeVisible();
  await p.getByText("Crear tarea", { exact: true }).click();
  await dialog.getByLabel("Título").fill("Estudiar memoria");
  await dialog.getByText("Guardar").click();
  await expect(p.getByText("Estudiar memoria")).toBeVisible();
  await p.keyboard.press("5");
  await p.getByText("Evento en esta fecha").click();
  await save("Revisión");
  await expect(p.getByText("Revisión")).toBeVisible();
  await p.keyboard.press("6");
  await p.keyboard.press("?");
  await dialog.getByText("Nuevo asiento").click();
  await dialog.getByLabel("Importe en USD").fill("24.75");
  await save("Libros");
  await p.getByRole("button", { name: "Ver el libro" }).click();
  await expect(p.getByRole("cell", { name: "Libros" })).toBeVisible();
  await p.setViewportSize({ width: 390, height: 844 });
  for (const key of ["4", "5", "6"]) {
    await p.keyboard.press(key);
    await expect(p.locator("main h1")).toHaveText(
      { "4": "Notas", "5": "Calendario", "6": "Dinero" }[key]!,
    );
    expect(
      await p.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
  }
});
