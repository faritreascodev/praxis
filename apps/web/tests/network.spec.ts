import { test, expect } from "@playwright/test";
test("el mismo proyecto reúne los cinco módulos", async ({ page }, info) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 1440, height: 930 });
  const headers = {
    Origin: "http://localhost:" + (process.env.WEB_PORT || "3100"),
  };
  async function create(path: string, data: object) {
    const result = await page.request.post("/api/v1/" + path, {
      data,
      headers,
    });
    expect(result.ok()).toBeTruthy();
    if (result.status() === 201) return (await result.json()).id as string;
  }
  await create("login", {
    email: "map@example.org",
    password: process.env.TEST_PASSWORD,
  });
  const project = await create("projects", { name: "Observatorio urbano" });
  const note = {
    project,
    notebook: "Investigación",
    pinned: false,
    links: [],
    body: "Trabajo de campo",
  };
  const source = await create("notes", { ...note, title: "Fuentes de datos" });
  const plan = await create("notes", { ...note, title: "Plan de entrevistas" });
  const hub = await create("notes", {
    ...note,
    title: "Movilidad y espacio público",
    pinned: true,
    links: [source, plan],
    body: "¿Cómo cambia el uso de las plazas cuando se amplían las rutas peatonales? #ciudad",
  });
  const day = "2027-03-14";
  for (const title of ["Preparar el mapa", "Revisar encuestas"])
    await create("tasks", { title, day, project, state: "doing", note: hub });
  const event = await create("events", {
    title: "Visita al barrio",
    starts: "10:00",
    ends: "11:30",
    project,
    day,
  });
  const cost = await create("journal", {
    title: "Material de campo",
    day,
    project,
    debit: "Gastos",
    credit: "Banco",
    cents: 3900,
  });
  for (const [target, label] of [
    [event, "Observación"],
    [cost, "Presupuesto"],
  ]) {
    const result = await page.request.put("/api/v1/connections", {
      headers,
      data: { source: hub, target, label },
    });
    expect(result.status()).toBe(204);
  }
  await page.goto("/");
  await page.getByText("Observatorio urbano", { exact: true }).click();
  await page.getByRole("button", { name: "Grafo", exact: true }).last().click();
  await expect(page.locator(".canvas canvas").first()).toBeVisible();
  await expect(page.locator(".related")).toHaveCount(7);
  await page
    .locator(".related")
    .filter({ hasText: "Movilidad y espacio público" })
    .getByRole("button")
    .first()
    .click();
  await expect(page.locator(".inspector h3")).toHaveText(
    "Movilidad y espacio público",
  );
  await expect(page.locator(".related")).toHaveCount(7);
  await page.screenshot({ path: info.outputPath("workspace.png") });
  await page.locator(".legend").getByText("Tarea", { exact: true }).click();
  await expect(page.getByText(/6 elementos/)).toBeVisible();
  await page.getByText("Abrir nota", { exact: true }).click();
  await expect(page.getByText("Observación", { exact: true })).toBeVisible();
  await page
    .locator(".paper")
    .getByText("Presupuesto", { exact: true })
    .click();
  await expect(page.locator("tr[aria-current=true]")).toContainText(
    "Material de campo",
  );
});
