import { test, expect, type Page } from "@playwright/test";
// Locate the rendered violet note by its fill, independently of the layout engine.
async function center(page: Page) {
  return page.locator(".canvas").evaluate((root) => {
    for (const c of root.querySelectorAll("canvas")) {
      const ctx = c.getContext("2d");
      if (!ctx) continue;
      const { data } = ctx.getImageData(0, 0, c.width, c.height);
      let sx = 0,
        sy = 0,
        n = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (
          data[i] === 118 &&
          data[i + 1] === 99 &&
          data[i + 2] === 223 &&
          data[i + 3] === 255
        ) {
          sx += (i / 4) % c.width;
          sy += Math.floor(i / 4 / c.width);
          n++;
        }
      }
      if (n > 30) {
        const bounds = c.getBoundingClientRect();
        return {
          x: bounds.left + ((sx / n) * bounds.width) / c.width,
          y: bounds.top + ((sy / n) * bounds.height) / c.height,
        };
      }
    }
    return null;
  });
}
test("arrastre, persistencia, redistribución y deshacer", async ({
  page: p,
}) => {
  test.setTimeout(60000);
  const headers = {
    Origin: "http://localhost:" + (process.env.WEB_PORT || "3100"),
  };
  const login = await p.request.post("/api/v1/login", {
    headers,
    data: {
      email: "positions@example.org",
      password: process.env.TEST_PASSWORD,
    },
  });
  expect(login.ok()).toBeTruthy();
  const { id } = await (
    await p.request.post("/api/v1/projects", {
      headers,
      data: { name: "Archivo" },
    })
  ).json();
  await p.request.post("/api/v1/notes", {
    headers,
    data: {
      title: "Conceptos",
      notebook: "Estudio",
      pinned: false,
      links: [],
      body: "Notas",
      project: id,
    },
  });
  const path = "/api/v1/graph/positions";
  async function stored() {
    const rows: { id: string; x: number; y: number }[] = await (
      await p.request.get(path)
    ).json();
    return rows.sort((a, b) => a.id.localeCompare(b.id));
  }
  let writes = 0;
  p.on("request", (r) => {
    if (r.url().endsWith(path) && r.method() === "PUT") writes++;
  });
  await p.goto("/");
  await p.getByText("Grafo", { exact: true }).click();
  await expect(p.getByText(/Posiciones guardadas/)).toBeVisible();
  const initial = await stored();
  expect(initial).toHaveLength(2);
  await expect.poll(() => center(p)).not.toBeNull();
  const node = (await center(p))!;
  const bounds = (await p.locator(".canvas").boundingBox())!;
  const dx = node.x > bounds.x + bounds.width / 2 ? -70 : 70;
  await p.mouse.move(node.x, node.y);
  await p.mouse.down();
  await p.mouse.move(node.x + dx, node.y + 15, { steps: 10 });
  await p.mouse.up();
  await expect.poll(stored).not.toEqual(initial);
  const moved = await stored();
  expect(moved.find((r) => r.id === id)).toEqual(
    initial.find((r) => r.id === id),
  );
  expect(writes).toBe(2);
  await p.reload();
  await p.getByText("Grafo", { exact: true }).click();
  await expect.poll(() => center(p)).not.toBeNull();
  expect(await stored()).toEqual(moved);
  expect(writes).toBe(2);
  await p.getByLabel("Redistribuir").click();
  await expect.poll(stored).not.toEqual(moved);
  await p.getByLabel("Deshacer distribución").click();
  await expect.poll(stored).toEqual(moved);
});
