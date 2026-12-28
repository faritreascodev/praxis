import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import type { Data } from "../app/model";
test("objetivo, tarea recurrente, papelera, tiempo, hábito y evidencia", async ({
  page: p,
}) => {
  test.setTimeout(120000);
  p.setDefaultTimeout(9000);
  await p.goto("/");
  await p.getByLabel("Correo electrónico").fill("life@example.org");
  await p.getByLabel("Contraseña").fill(process.env.TEST_PASSWORD!);
  await p.getByText("Entrar", { exact: true }).click();
  await expect(p.getByRole("heading", { name: "Mi día" })).toBeVisible();
  const dialog = p.getByRole("dialog");
  const space = async () =>
    (await (await p.request.get("/api/v1/workspace")).json()) as Data;
  const go = async (key: string, title: string) => {
    await p.keyboard.press(key);
    await expect(p.locator("main h1")).toHaveText(title);
  };
  const save = async () => {
    await dialog.getByRole("button", { name: "Guardar", exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(p.locator("[aria-busy=true]")).toHaveCount(0);
  };

  await go("o", "Objetivos");
  await p.getByRole("button", { name: "Nuevo objetivo" }).click();
  await dialog.getByLabel("Título").fill("Autonomía técnica");
  await dialog.getByText("Añadir resultado").click();
  await dialog.getByLabel("Resultado 1", { exact: true }).fill("Servicios");
  await dialog.getByLabel("Actual").fill("1");
  await dialog.getByLabel("Meta").fill("4");
  await save();
  await expect(p.getByText("25 %")).toBeVisible();

  await p.keyboard.press("t");
  await dialog.getByLabel("Título").fill("Practicar SQL");
  await dialog.getByLabel("Nuevo paso").fill("Consultas");
  await dialog.getByLabel("Nuevo paso").press("Enter");
  await dialog.getByLabel("Planificar para").fill("2020-01-01");
  await dialog.getByLabel("Repetición").selectOption("daily");
  await dialog
    .getByLabel("Objetivo")
    .selectOption({ label: "Autonomía técnica" });
  await save();
  await go("3", "Tareas");
  await expect(p.getByText("0/1")).toBeVisible();
  await p.getByRole("button", { name: "Completar" }).click();
  await expect(p.locator("article")).toHaveCount(2);
  await p.getByText("Ocultar hechas").click();
  await expect(p.locator("article")).toHaveCount(1);
  await p.locator("article .detail").click();
  await dialog.getByRole("button", { name: "Eliminar" }).click();
  await expect(p.locator("article")).toHaveCount(0);
  await p.getByRole("button", { name: "Deshacer" }).click();
  await expect(p.locator("article")).toHaveCount(1);

  await go("f", "Enfoque");
  await p.getByLabel("¿En qué vas a trabajar?").fill("Consultas");
  await p.getByRole("button", { name: "Iniciar" }).click();
  await expect(p.getByRole("timer")).toBeVisible();
  await p.reload();
  await expect(
    p.getByRole("button", { name: /Temporizador en marcha/ }),
  ).toBeVisible();
  await go("f", "Enfoque");
  await p.waitForTimeout(1100);
  await p.getByRole("button", { name: "Detener y guardar" }).click();
  await expect(
    p.getByRole("button", { name: "Continuar Consultas" }),
  ).toBeVisible();

  await go("r", "Hábitos");
  await p.getByRole("button", { name: "Nuevo hábito" }).click();
  await dialog.getByLabel("Título").fill("Leer");
  await save();
  const tick = p.locator(".tick:not([disabled])").last();
  await tick.click();
  await expect(p.getByText("1 de 3 esta semana")).toBeVisible();
  await expect(p.locator(".tick[aria-pressed=true]")).toHaveCount(1);

  await go("l", "Aprendizaje");
  await p.getByText("Importar CSV").click();
  await dialog.locator("input[type=file]").setInputFiles({
    name: "cursos.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Curso,Instructor,Avance\nPostgreSQL,Ana,100\n,x,\n"),
  });
  await expect(
    dialog.getByText("1 listos, 0 repetidos, 1 con errores"),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Importar 1" }).click();
  await dialog.getByRole("button", { name: "Listo", exact: true }).click();
  await expect(p.getByText("PostgreSQL")).toBeVisible();
  await p.getByRole("button", { name: "Competencias" }).click();
  await p.getByRole("button", { name: "Competencia", exact: true }).click();
  await dialog.getByLabel("Título").fill("SQL");
  await save();
  await expect(p.getByText(/Sin evaluar\./)).toBeVisible();
  await p.getByRole("button", { name: "Evidencia", exact: true }).click();
  await dialog.getByLabel("Qué hiciste").fill("Informe con ventanas");
  await dialog.getByLabel("Nivel demostrado").selectOption("3");
  await save();
  await expect(p.getByText("3 · Implementación autónoma")).toBeVisible();

  await go("v", "Revisiones");
  await p.getByRole("button", { name: "Escribir" }).click();
  await dialog.getByLabel("¿Qué aprendí?").fill("Funciones de ventana");
  await save();
  await expect(p.getByText("Funciones de ventana")).toBeVisible();
  await expect(
    p.getByRole("row", { name: /Tareas completadas/ }),
  ).toContainText("1");

  await go("5", "Calendario");
  await p.getByRole("button", { name: "Nuevo evento" }).click();
  await dialog.getByLabel("Título").fill("Clase");
  await dialog.getByLabel("Repetición").selectOption("daily");
  await save();
  await p.getByRole("button", { name: "Semana", exact: true }).click();
  await p.getByLabel("Semana siguiente").click();
  await expect(p.locator(".weekView .slot")).toHaveCount(7);
  await go("u", "Próximamente");
  await expect(p.getByText("Clase").first()).toBeVisible();

  await go(",", "Datos y ajustes");
  const [file] = await Promise.all([
    p.waitForEvent("download"),
    p.getByRole("button", { name: "Exportar espacio" }).click(),
  ]);
  await p.locator("input[type=file]").setInputFiles(await file.path());
  await expect(p.getByText("Todo el contenido ya estaba")).toBeVisible();
  const result = await space();
  expect(result.time_entries).toHaveLength(1);
  expect(result.evidence).toHaveLength(1);

  // Every page must fit a phone and keep accessible names and contrast in both themes.
  const pages: [string, string][] = [
    ["h", "Inicio"],
    ["u", "Próximamente"],
    ["3", "Tareas"],
    ["o", "Objetivos"],
    ["r", "Hábitos"],
    ["l", "Aprendizaje"],
    ["f", "Enfoque"],
    ["v", "Revisiones"],
    [",", "Datos y ajustes"],
  ];
  const problems: unknown[] = [];
  for (const dark of [false, true]) {
    if (dark) {
      await p.setViewportSize({ width: 1280, height: 800 });
      await p.getByText("Tema oscuro").click();
    }
    await p.setViewportSize({ width: 390, height: 844 });
    for (const [key, title] of pages) {
      await go(key, title);
      await p.evaluate(() =>
        Promise.all(document.getAnimations().map((a) => a.finished)),
      );
      const width = await p.evaluate(
        () => document.documentElement.scrollWidth,
      );
      if (width > 390) problems.push([title, width]);
      const report = await new AxeBuilder({ page: p })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      for (const v of report.violations)
        problems.push([
          title,
          dark,
          v.id,
          v.nodes
            .map((n) => n.target + " " + n.failureSummary?.slice(0, 160))
            .slice(0, 2),
        ]);
    }
  }
  expect(problems).toEqual([]);
});
