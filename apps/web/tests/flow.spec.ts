import { test, expect } from "@playwright/test";
test("captura a ejecución", async ({ page: p }) => {
  p.setDefaultTimeout(9000);
  await p.goto("/");
  await p.getByLabel("Correo electrónico").fill("test@example.org");
  await p.getByLabel("Contraseña").fill(process.env.TEST_PASSWORD!);
  await p.getByText("Entrar", { exact: true }).click();
  await p.getByLabel("Nuevo proyecto").click();
  await p.getByLabel("Nombre").fill("Curso");
  await p.getByText("Guardar").click();
  await p.getByText("Bandeja de entrada").click();
  await p.getByLabel("Agregar tarea").fill("Practicar");
  await p.getByLabel("Agregar tarea").press("Enter");
  await p.getByText("Practicar").click();
  await p
    .getByRole("combobox", { name: "Proyecto" })
    .selectOption({ label: "Curso" });
  const d = new Date();
  await p
    .getByLabel("Planificar para")
    .fill(
      new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10),
    );
  await p.getByLabel("Estado").selectOption("doing");
  await p.getByText("Guardar").click();
  await expect(p.getByText("Practicar")).toHaveCount(0);
  await p
    .getByRole("complementary")
    .getByRole("button", { name: "Mi día" })
    .click();
  await p.getByText("Kanban").click();
  await p
    .locator("article")
    .dragTo(p.locator("section").filter({ hasText: "Por hacer" }));
  await expect(
    p.locator("section").filter({ hasText: "Por hacer" }),
  ).toContainText("Practicar");
  await p.getByLabel("Completar").click();
  await expect(p.locator("span.done")).toHaveText("Practicar");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.reload();
  await expect(p.getByText("Practicar")).toBeVisible();
  await p.getByLabel("Menú").click();
  await p.getByText("Cerrar sesión").click();
  await expect(p.getByText("Entrar")).toBeVisible();
});
