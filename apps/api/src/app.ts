import { layout } from "./layout.ts";
import { notes } from "./notes.ts";
import { search } from "./search.ts";
import { connections } from "./connections.ts";
import { task } from "./task.ts";
import { modules, readModules } from "./modules.ts";
import express from "express";
import helmet from "helmet";
import cookies from "cookie-parser";
import { z } from "zod";
import { auth } from "./auth.ts";
import type { DB } from "./db.ts";
export function app(db: DB) {
  const api = express();
  api.use(
    helmet(),
    cookies(),
    (req, res, next) => {
      res.set("Cache-Control", "no-store");
      res.on("finish", () =>
        console.info(
          JSON.stringify({ method: req.method, status: res.statusCode }),
        ),
      );
      if (
        req.method !== "GET" &&
        req.get("origin") !== (process.env.ORIGIN || "http://localhost:3100")
      ) {
        res.sendStatus(403);
        return;
      }
      next();
    },
    express.json({ limit: "256kb" }),
  );
  api.get("/health", async (_, res) => {
    await db.query("select 1");
    res.sendStatus(200);
  });
  api.use("/api/v1", auth(db));
  api.get("/api/v1/search", search(db));
  api.use("/api/v1", layout(db), connections(db), notes(db), modules(db));
  const { query } = db;
  api.get("/api/v1/workspace", async (_, res) => {
    const params = [res.locals.space];
    const tasks = await query(
      "select id,title,state,day::text,project,note,priority,created from tasks where space=$1 order by priority desc,created desc",
      params,
    );
    const projects = await query(
      "select id,name from projects where space=$1 order by name",
      params,
    );
    const edges = await query(
      "select source,target,label from connections where space=$1",
      params,
    );
    res.json({
      connections: edges,
      tasks,
      projects,
      ...(await readModules(db, res.locals.space)),
    });
  });
  api.post("/api/v1/projects", async (req, res) => {
    const { name } = z
      .strictObject({ name: z.string().trim().min(1).max(80) })
      .parse(req.body);
    const [project] = await query(
      "insert into projects(space,name) values($1,$2) returning id",
      [res.locals.space, name],
    );
    res.status(201).json(project);
  });

  for (const method of ["post", "put"] as const) {
    const create = method === "post";
    api[method](
      create ? "/api/v1/tasks" : "/api/v1/tasks/:id",
      async (req, res) => {
        const t = task.parse(req.body);
        const args = [
          res.locals.space,
          t.title,
          t.day,
          t.state,
          t.project,
          t.note,
          t.priority,
        ];
        if (!create)
          args.push(z.uuid().parse((req.params as { id: string }).id));
        const [row] = await query(
          create
            ? "insert into tasks(space,title,day,state,project,note,priority) values($1,$2,$3,$4,$5,$6,$7) returning id"
            : "update tasks set title=$2,day=$3,state=$4,project=$5,note=$6,priority=$7 where space=$1 and id=$8 returning id",
          args,
        );
        if (!row) {
          res.sendStatus(404);
          return;
        }
        res.status(create ? 201 : 200).json(row);
      },
    );
  }
  const errors: express.ErrorRequestHandler = (err, _, res, _next) => {
    res.sendStatus(
      err instanceof z.ZodError || err.status === 400
        ? 400
        : err.code === "23503"
          ? 404
          : err.code === "23505"
            ? 409
            : err.status === 413
              ? 413
              : 500,
    );
  };
  api.use(errors);
  return api;
}
